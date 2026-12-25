import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import Stripe from 'stripe';

Object.assign(process.env, { STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_test', RESEND_API_KEY: 're_test', MAIL_FROM: 'Fixlist <a@example.com>', ADMIN_PASSWORD: 'pw', BASE_URL: 'http://shop.test', DEMO_MODE: '' });
const { createApp } = await import('../src/server.js');
const { openStore } = await import('../src/store.js');
const { audit } = await import('../src/audit.js');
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
  assert.match(report, /Your full report/);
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
  for (const p of ['/', '/guides', '/guides/page-title', '/terms', '/privacy', '/sitemap.xml', '/robots.txt', '/health', '/style.css', '/samples', '/samples/cafe/', '/samples/repairs/', '/samples/salon/', '/samples/sample.js']) assert.equal((await get(p)).status, 200, p);
  for (const p of ['/scan/nope', '/report/nope', '/guides/constructor', '/paid']) assert.equal((await get(p)).status, 404, p);
  assert.equal((await get('/admin')).status, 401);
  assert.equal((await get('/admin', { authorization: 'Basic ' + btoa('x:pw') })).status, 200);
  assert.equal((await post('/scan', { url: 'http://169.254.169.254/' })).status, 400);
  assert.equal((await post('/scan', {})).status, 400);
});

test('one visitor cannot scan without limit', async () => {
  let last;
  for (let i = 0; i < 16; i++) last = await post('/scan', { url: 'bobs.test' });
  assert.equal(last.status, 429);
});
