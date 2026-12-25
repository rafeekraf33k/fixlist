import express from 'express';
import Stripe from 'stripe';
import { createHash, timingSafeEqual } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { config, price } from './config.js';
import { openStore } from './store.js';
import { auditIsolated } from './isolate.js';
import { normalizeUrl, FetchError } from './fetcher.js';
import { deliverDue } from './mailer.js';
import { CHECKS, CHECK_BY_ID } from './checks.js';
import * as view from './views.js';

const MAX_ACTIVE_SCANS = 3;
const SCANS_PER_HOUR = 15;

const samplePages = Object.fromEntries(['cafe', 'repairs', 'salon'].map((n) => [n,
  readFileSync(new URL(`../public/samples/${n}/index.html`, import.meta.url), 'utf8').replaceAll('{{base}}', config.baseUrl)]));

export function createApp({ store, stripe, audit = auditIsolated }) {
  const app = express();
  const open = config.demo || !!stripe; // whether the list can be bought
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; form-action 'self' https://checkout.stripe.com; base-uri 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      // Report links are secret, so never pass them to other sites.
      'Referrer-Policy': 'no-referrer',
      ...(config.baseUrl.startsWith('https:') && { 'Strict-Transport-Security': 'max-age=31536000' }),
    });
    next();
  });

  // Called by both the webhook and the return page, whichever comes first.
  async function fulfil(sessionId) {
    const s = await stripe.checkout.sessions.retrieve(sessionId);
    if (s.payment_status === 'unpaid' || s.status !== 'complete') return null;
    if (!s.metadata?.scan_id || !store.scan(s.metadata.scan_id)) {
      // Not a Fixlist purchase: the Stripe account may be shared with another product.
      if (s.metadata?.scan_id) console.error('PAID ORDER WITHOUT A SCAN, refund or redo by hand:', s.id);
      return null;
    }
    const order = store.addOrder({ sessionId: s.id, scanId: s.metadata.scan_id, email: s.customer_details?.email || null, amount: s.amount_total, currency: s.currency });
    deliverDue(store);
    return order;
  }

  app.post('/webhook', express.raw({ type: '*/*', limit: '1mb' }), async (req, res) => {
    if (!stripe || !config.webhookSecret) return res.sendStatus(503);
    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, req.get('stripe-signature') || '', config.webhookSecret);
    } catch {
      return res.status(400).send('Bad signature');
    }
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded')
      await fulfil(event.data.object.id); // an error gives a 500, so Stripe tries again
    res.json({ received: true });
  });

  // Before the static folder, which would otherwise redirect /samples to /samples/.
  app.get('/samples', (req, res) => res.send(view.samples()));
  // WhatsApp only shows a link's picture if its address is complete, so fill ours in.
  app.get('/samples/:name/', (req, res, next) => {
    const page = req.path.endsWith('/') && samplePages[req.params.name];
    if (page) res.send(page); else next();
  });
  app.use(express.static(fileURLToPath(new URL('../public', import.meta.url)), { maxAge: '1h' }));
  app.use(express.urlencoded({ extended: false, limit: '10kb' }));

  // /?site=their-shop.com puts the address on the sign, ready to check. Handy in messages and QR codes.
  app.get('/', (req, res) => res.send(view.home({ open, value: typeof req.query.site === 'string' ? req.query.site.slice(0, 200) : '' })));
  app.get('/health', (req, res) => res.send('ok'));

  const hits = new Map();
  const timer = setInterval(() => { for (const [k, v] of hits) if (v.until < Date.now()) hits.delete(k); }, 60_000);
  timer.unref();
  const allowed = (ip) => {
    let h = hits.get(ip);
    if (!h || h.until < Date.now()) hits.set(ip, (h = { n: 0, until: Date.now() + 3600_000 }));
    return ++h.n <= SCANS_PER_HOUR;
  };

  let active = 0;
  app.post('/scan', async (req, res) => {
    const value = String(req.body?.url || '').slice(0, 500);
    const fail = (code, error) => res.status(code).send(view.home({ error, value, open }));
    let url;
    try { url = normalizeUrl(value); } catch (e) { return fail(400, e.message); }
    if (!allowed(req.ip)) return fail(429, 'You’ve run a lot of checks. Please try again in an hour.');
    if (active >= MAX_ACTIVE_SCANS) return fail(503, 'We’re checking a few other websites right now. Please try again in a minute.');
    active++;
    try {
      const result = await audit(url, { userAgent: `FixlistBot/1.0 (+${config.baseUrl})` });
      res.redirect(303, `/scan/${store.addScan(result)}`);
    } catch (e) {
      if (!(e instanceof FetchError)) console.error('Scan failed:', e);
      fail(422, e instanceof FetchError ? e.message : 'Something broke while we were checking that website. Please try again.');
    } finally {
      active--;
    }
  });

  app.get('/scan/:id', (req, res, next) => {
    const scan = store.scan(req.params.id);
    if (!scan) return next();
    res.set('Cache-Control', 'no-store').send(view.scanPage(scan, { canceled: 'canceled' in req.query, open }));
  });

  app.post('/checkout', async (req, res, next) => {
    const scan = store.scan(String(req.body?.scan || ''));
    if (!scan || !scan.result.issues.length) return next();
    if (config.demo) {
      const o = store.addOrder({ sessionId: `demo_${scan.id}`, scanId: scan.id, email: null, amount: config.priceCents, currency: config.currency });
      return res.redirect(303, `/report/${o.token}`);
    }
    if (!stripe) return res.status(503).send(view.message('We can’t take payments yet', 'We’re still setting them up. Please come back soon.'));
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ quantity: 1, price_data: { currency: config.currency, unit_amount: config.priceCents, product_data: { name: `Fix list for ${scan.host}`.slice(0, 200) } } }],
      metadata: { scan_id: scan.id },
      success_url: `${config.baseUrl}/paid?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.baseUrl}/scan/${scan.id}?canceled`,
    });
    res.redirect(303, session.url);
  });

  app.get('/paid', async (req, res, next) => {
    const sid = String(req.query.session_id || '');
    if (!stripe || !/^cs_[A-Za-z0-9_]+$/.test(sid)) return next();
    const order = await fulfil(sid);
    if (!order) return res.send(view.waiting());
    res.redirect(303, `/report/${order.token}`);
  });

  app.get('/report/:token', (req, res, next) => {
    const scan = store.report(req.params.token);
    if (!scan) return next();
    res.set('Cache-Control', 'private, no-store').send(view.reportPage(scan));
  });

  app.get('/guides', (req, res) => res.send(view.guides()));
  app.get('/guides/:id', (req, res, next) => Object.hasOwn(CHECK_BY_ID, req.params.id) ? res.send(view.guide(CHECK_BY_ID[req.params.id])) : next());
  app.get('/terms', (req, res) => res.send(view.terms()));
  app.get('/privacy', (req, res) => res.send(view.privacy()));
  app.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nAllow: /\nSitemap: ${config.baseUrl}/sitemap.xml\n`));
  app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/guides', ...CHECKS.map((c) => `/guides/${c.id}`)].map((p) => `<url><loc>${view.esc(config.baseUrl + p)}</loc></url>`).join('')}</urlset>`));

  const digest = (s) => createHash('sha256').update(s).digest();
  app.get('/admin', (req, res, next) => {
    if (!config.adminPassword) return next();
    const given = Buffer.from((req.get('authorization') || '').replace(/^Basic /i, ''), 'base64').toString().replace(/^[^:]*:/, '');
    if (!timingSafeEqual(digest(given), digest(config.adminPassword))) return res.set('WWW-Authenticate', 'Basic realm="Fixlist"').status(401).send('Password needed');
    res.set('Cache-Control', 'no-store').send(view.admin(store.stats()));
  });

  app.use((req, res) => res.status(404).send(view.message('There’s nothing here', 'This page doesn’t exist, or the free result has expired. Free results are deleted after a while, so you can simply run the check again.')));
  app.use((err, req, res, next) => {
    if (!(err.status < 500)) console.error(err);
    if (res.headersSent) return next(err);
    res.status(err.status || 500).send(view.message('Something broke on our side', 'Please try again in a minute. If you’ve paid, your list is safe and we’ll email you the link.'));
  });
  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const store = openStore(config.dbPath);
  const stripe = config.stripeKey ? new Stripe(config.stripeKey) : null;
  setInterval(() => deliverDue(store), 60_000);
  setInterval(() => store.cleanup(), 3600_000);
  store.cleanup();
  createApp({ store, stripe }).listen(config.port, () => {
    console.log(`Fixlist is running at ${config.baseUrl}. Report price: ${price}.`);
    if (config.demo) console.log('DEMO MODE: reports unlock without payment.');
    else if (!stripe) console.log('Payments are off until STRIPE_SECRET_KEY is set.');
    if (!config.resendKey || !config.mailFrom) console.log('Report emails are off until RESEND_API_KEY and MAIL_FROM are set.');
  });
}
