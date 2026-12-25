# Fixlist

A self-running shop that sells website checkups. A visitor types in a web address, sees a free score, and pays once to open the full fix list. The list opens straight away and the link is emailed to them.

## What runs by itself

- The 32 automated checks and the written report
- Payment (Stripe) and unlocking, even if the buyer closes the tab after paying
- Report emails (Resend), retried if sending fails
- 32 free guide pages, one per check, with a sitemap, so search engines have something to find
- Removal of unsold scans after 30 days

## What still needs you

- The one-time setup below
- Bringing in visitors
- Refunds (one click in Stripe) and the occasional customer email
- Tax on your income, and sales tax or VAT if it applies where you live

## Try it on your computer

Needs Node 22.13 or newer. Demo mode unlocks reports without payment.

```bash
npm install
```

```bash
npm run demo
```

Then open http://localhost:3000. Run the tests with `npm test`.

## Go live

1. **Hosting.** Put this folder in a private GitHub repository. In Render, choose New, then Blueprint, and pick the repository. The saved orders need a persistent disk, which needs a paid plan. Leave the two Stripe values empty for now.
2. **Stripe.** Create an account, which needs your ID and bank details. Stay in test mode for now.
3. **Payment notices.** In Stripe, add a webhook for `https://YOUR-ADDRESS/webhook` with the events `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
4. **Keys.** In Render, set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` together. The app refuses to start with only the first.
5. **Email.** In Resend, verify a domain you own, then set `RESEND_API_KEY` and `MAIL_FROM`. Without this, buyers still get the report on screen but no email.
6. **Test.** Buy a report with Stripe's test card `4242 4242 4242 4242`. Check the report, the email and `/admin` (any user name, plus `ADMIN_PASSWORD`).
7. **Switch on.** Repeat steps 3 and 4 with your live Stripe keys, and read `/terms` and `/privacy` to make sure they suit you.

With your own domain, also set `BASE_URL` to it. All settings are listed in `.env.example`.

## How it looks, and why

Your website is a shop, so the pages are one too. The address you type is lettered on the shop's sign. The score is how far its shutter is up, so 76 out of 100 means customers have to duck.

- Words painted on metal are in Stick No Bills. Words on signs and paper are in Archivo. Both are free to use, and their licences are in `public`.
- The colours in `public/style.css` come from the photos.
- The photos in `public/img` are real, licensed CC BY 2.0, cropped and edited. Keep the credits at the bottom of the pages, or replace the photos.
- `share.jpg` and `img/share-0.jpg` to `share-100.jpg` are the pictures WhatsApp shows with a link. A result uses the one nearest its score. They are screenshots of these pages, so make new ones if you change the design.
- The example on the homepage comes from the real check, so it always matches what a customer gets.

## A ready-made link for one shop

`https://YOUR-ADDRESS/?site=their-shop.com` opens the homepage with their address already on the sign. They only have to press the button. Use it in messages and QR codes: unlike a result link, it never expires.

## Sample websites

`/samples` shows three sites to show to small businesses: a cafeteria, a repair company and a ladies' salon. Each one is a separate folder in `public/samples`, with its own design. Prices and wording, in both languages, are in each `index.html`. The photos are real, licensed CC BY 2.0, and credited at the bottom of each page: keep the credits, or replace the photos with the client's own.

Run only one copy of the app at a time, because orders are kept in a single SQLite file. Back up that disk: it holds your buyers' reports.
