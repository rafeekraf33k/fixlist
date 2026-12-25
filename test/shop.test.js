import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import Stripe from 'stripe';

Object.assign(process.env, { STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_test', RESEND_API_KEY: 're_test', MAIL_FROM: 'Fixlist <a@example.com>', ADMIN_PASSWORD: 'pw', BASE_URL: 'http://shop.test', DEMO_MODE: '' });
const { createApp } = await import('../src/server.js');
const { openStore } = await import('../src/store.js');
const { audit } = await import('../src/audit.js');
const { CHECKS } = await import('../src/checks.js');
const { deliverDue } = await import('../src/mailer.js');

const listen = (h) => new Promise((r) => { const s = http.createServer(h).listen(0, '127.0.0.1', () => r(s)); });
const store = openStore(':memory:');
const sessions = {}, emails = [];
let mailUp = true, shop, fakeStripe, base, stripe;
const realFetch = globalThis.fetch;

before(async () => {
  fakeStripe = await listen((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c)).on('end', () => {
      let s;
      if (req.method === 'POST') {
        const f = new URLSearchParams(b), id = `cs_test_${Object.keys(sessions).length + 1}`;
        s = sessions[id] = { id, object: 'checkout.session', status: 'open', payment_status: 'unpaid', url: `https://checkout.stripe.com/${id}`, amount_total: +f.get('line_items[0][price_data][unit_amount]'), currency: f.get('line_items[0][price_data][currency]'), metadata: { scan_id: f.get('metadata[scan_id]') }, customer_details: null };
      } else s = sessions[req.url.split('/').pop()];
      res.writeHead(s ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(s || { error: { message: 'No such session' } }));
    });
  });
  stripe = new Stripe('sk_test_x', { host: '127.0.0.1', port: fakeStripe.address().port, protocol: 'http', maxNetworkRetries: 0 });
  globalThis.fetch = async (u, o) => {
    if (!String(u).startsWith('https://api.resend.com')) return realFetch(u, o);
    if (!mailUp) return new Response('down', { status: 500 });
    emails.push({ key: o.headers['idempotency-key'], ...JSON.parse(o.body) });
    return new Response('{"id":"1"}');
  };
  const html = '<html><head><title>Home</title></head><body><p><img src="&lt;script&gt;x.jpg"></p></body></html>';
  const fetcher = async (url) => ({ url, status: 200, headers: { 'content-type': 'text/html' }, body: html, ttfb: 50, hops: [] });
  shop = await listen(createApp({ store, stripe, audit: (u) => audit(u, { fetcher }) }));
  base = `http://127.0.0.1:${shop.address().port}`;
});
after(() => { shop.close(); fakeStripe.close(); globalThis.fetch = realFetch; });

const get = (p, h) => realFetch(base + p, { redirect: 'manual', headers: h });
const post = (p, f) => realFetch(base + p, { method: 'POST', body: new URLSearchParams(f), redirect: 'manual' });
const hook = (id, secret = 'whsec_test') => {
  const payload = JSON.stringify({ id: 'evt_1', object: 'event', type: 'checkout.session.completed', data: { object: { id } } });
  return realFetch(base + '/webhook', { method: 'POST', body: payload, headers: { 'content-type': 'application/json', 'stripe-signature': stripe.webhooks.generateTestHeaderString({ payload, secret }) } });
};
const newSession = async () => {
  const scan = (await post('/scan', { url: 'bobs.test' })).headers.get('location');
  const pay = await post('/checkout', { scan: scan.split('/').pop() });
  return { scan, id: pay.headers.get('location').split('/').pop() };
};
const pay = (id) => Object.assign(sessions[id], { status: 'complete', payment_status: 'paid', customer_details: { email: 'buyer@example.com' } });
const settle = () => new Promise((r) => setTimeout(r, 30));

test('scan, pay, deliver once', async () => {
  const { scan, id } = await newSession();
  const free = await (await get(scan)).text();
  assert.match(free, /Get the full fix list/);
  assert.equal((free.match(/How to fix it<\/h4>/g) || []).length, 1, 'only one fix is free');
  assert.equal(sessions[id].amount_total, 1900);

  assert.match(await (await get(`/paid?session_id=${id}`)).text(), /still processing/, 'no report before payment');
  assert.equal((await hook(id)).status, 200);
  assert.equal(store.stats().orders.length, 0, 'a completed but unpaid session delivers nothing');

  pay(id);
  const [a, b, c] = await Promise.all([hook(id), get(`/paid?session_id=${id}`), hook(id)]);
  assert.deepEqual([a.status, b.status, c.status], [200, 303, 200]);
  await settle();
  assert.equal(store.stats().orders.length, 1);
  assert.equal(emails.length, 1);
  assert.deepEqual(emails[0].to, ['buyer@example.com']);
  const link = b.headers.get('location');
  assert.ok(emails[0].text.includes(`http://shop.test${link}`));
  const report = await (await get(link)).text();
  assert.match(report, /Your full fix list/);
  assert.ok(!report.includes('<script>x.jpg'), 'text from the scanned site is escaped');
});

test('forged payment notices are rejected', async () => {
  const { id } = await newSession();
  pay(id);
  const n = store.stats().orders.length;
  assert.equal((await hook(id, 'whsec_wrong')).status, 400);
  assert.equal(store.stats().orders.length, n);
});

test('a failed email is retried', async () => {
  const { id } = await newSession();
  pay(id);
  mailUp = false;
  const n = emails.length;
  await hook(id); await settle();
  assert.equal(emails.length, n);
  mailUp = true;
  const realNow = Date.now;
  Date.now = () => realNow() + 10 * 60_000;
  await deliverDue(store);
  Date.now = realNow;
  assert.equal(emails.length, n + 1);
});

test('pages, admin lock and bad input', async () => {
  for (const p of ['/', '/guides', '/guides/page-title', '/terms', '/privacy', '/sitemap.xml', '/robots.txt', '/health', '/style.css', '/samples', '/samples/cafe/', '/samples/repairs/', '/samples/salon/']) assert.equal((await get(p)).status, 200, p);
  for (const p of ['/scan/nope', '/report/nope', '/guides/constructor', '/paid']) assert.equal((await get(p)).status, 404, p);
  assert.equal((await get('/admin')).status, 401);
  assert.equal((await get('/admin', { authorization: 'Basic ' + btoa('x:pw') })).status, 200);
  assert.equal((await post('/scan', { url: 'http://169.254.169.254/' })).status, 400);
  assert.equal((await post('/scan', {})).status, 400);
});

test('the homepage and a result: pictures load, photographers are credited, the shutter is as high as the score', async () => {
  const { load } = await import('cheerio');
  const css = await (await get('/style.css')).text();
  for (const f of new Set([...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]))) assert.equal((await get(f)).status, 200, f);
  const $ = load(await (await get('/')).text());
  assert.equal($('h1').length, 1);
  assert.equal($('.row li a').length, CHECKS.length, 'every check is listed, with its guide');
  for (const el of $('img,script[src]').toArray()) assert.equal((await get($(el).attr('src'))).status, 200);
  assert.match($('footer .credits').text(), /CC BY 2\.0/);
  assert.doesNotThrow(() => JSON.parse($('script[type="application/ld+json"]').text()));

  const scan = (await post('/scan', { url: 'bobs.test' })).headers.get('location');
  const page = load(await (await get(scan)).text());
  const score = +page('.big b').text();
  assert.equal(page('h1').text(), 'bobs.test');
  assert.equal(page('.shop').attr('style'), `--up:${score / 100}`);
  for (const p of [$, page]) {
    const share = new URL(p('meta[property="og:image"]').attr('content'));
    assert.equal(share.origin, 'http://shop.test');
    assert.equal((await get(share.pathname)).status, 200, share.pathname);
  }
});

test('a link can put an address on the sign, but nothing else', async () => {
  const { load } = await import('cheerio');
  const at = async (q) => load(await (await get(`/?${q}`)).text())('#url').attr('value');
  assert.equal(await at('site=bobs.test'), 'bobs.test');
  assert.equal(await at('site=a&site=b'), '');
  const evil = await (await get(`/?site=${encodeURIComponent('"><script>x</script>')}`)).text();
  assert.ok(!evil.includes('<script>x'));
});

test('a wrong address keeps what was typed and says what to do', async () => {
  const { load } = await import('cheerio');
  const res = await post('/scan', { url: 'my shop' });
  const $ = load(await res.text()), input = $('#url');
  assert.equal(res.status, 400);
  assert.equal(input.attr('value'), 'my shop');
  assert.match($(`#${input.attr('aria-describedby')}`).text(), /yourshop\.com/);
});

test('sample sites are complete: every picture, font and script loads, in both languages', async () => {
  const { load } = await import('cheerio');
  for (const name of ['cafe', 'repairs', 'salon']) {
    const page = `/samples/${name}/`, html = await (await get(page)).text(), $ = load(html);
    assert.ok(!html.includes('{{'), 'the link preview address is filled in');
    assert.equal($('meta[property="og:image"]').attr('content'), `http://shop.test${page}share.jpg`);
    assert.match($('.sample').text(), /Sample website/, 'it says that the business is made up');
    assert.match($('footer').text(), /CC BY 2\.0/, 'photographers are credited');
    for (const el of $('span[lang=en]:not(.stay)').toArray()) assert.ok($(el).siblings('[lang=ar]').length || $(el).parent().siblings().find('[lang=ar]').length || $(el).parent().find('[lang=ar]').length || $(el).closest('p,div,li').find('[lang=ar]').length || /suits me/.test($(el).text()), `no Arabic beside: ${$(el).text()}`);
    const css = await (await get(`${page}style.css`)).text();
    const files = [...$('img,script').map((_, e) => $(e).attr('src')).get(), ...$('link[href]').map((_, e) => $(e).attr('href')).get(), 'share.jpg', ...[...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1])];
    for (const f of new Set(files)) assert.equal((await get(new URL(f, `http://x${page}`).pathname)).status, 200, `${name}: ${f}`);
  }
  assert.equal((await get('/samples/cafe')).status, 301);
});

test('one visitor cannot scan without limit', async () => {
  let last;
  for (let i = 0; i < 16; i++) last = await post('/scan', { url: 'bobs.test' });
  assert.equal(last.status, 429);
});
