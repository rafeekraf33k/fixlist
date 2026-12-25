const e = process.env;
const live = /^(sk|rk)_live_/.test(e.STRIPE_SECRET_KEY || '');

export const config = {
  port: Number(e.PORT) || 3000,
  baseUrl: (e.BASE_URL || e.RENDER_EXTERNAL_URL || `http://localhost:${Number(e.PORT) || 3000}`).replace(/\/$/, ''),
  dbPath: e.DB_PATH || 'data/fixlist.db',
  priceCents: Number(e.PRICE_CENTS) || 1900,
  currency: (e.CURRENCY || 'usd').toLowerCase(),
  stripeKey: e.STRIPE_SECRET_KEY || '',
  webhookSecret: e.STRIPE_WEBHOOK_SECRET || '',
  resendKey: e.RESEND_API_KEY || '',
  mailFrom: e.MAIL_FROM || '',
  businessName: e.BUSINESS_NAME || 'Fixlist',
  supportEmail: e.SUPPORT_EMAIL || '',
  adminPassword: e.ADMIN_PASSWORD || '',
  trustProxy: Number(e.TRUST_PROXY ?? 1),
  demo: e.DEMO_MODE === '1',
};

if (config.demo && live) throw new Error('DEMO_MODE gives reports away for free. Remove it before using a live Stripe key.');
if (config.stripeKey && !config.webhookSecret) throw new Error('STRIPE_WEBHOOK_SECRET is missing. Without it, some paid orders would not be delivered.');
if (live && !config.supportEmail) throw new Error('SUPPORT_EMAIL is missing. Paying customers need a way to reach you.');

export const price = new Intl.NumberFormat('en', { style: 'currency', currency: config.currency, minimumFractionDigits: config.priceCents % 100 ? 2 : 0 }).format(config.priceCents / 100);
