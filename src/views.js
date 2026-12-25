import { config, price } from './config.js';
import { CHECKS, CHECK_BY_ID, CATEGORIES } from './checks.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const br = (s) => esc(s).replace(/\n/g, '<br>');
const date = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const money = (c, cur) => new Intl.NumberFormat('en', { style: 'currency', currency: cur }).format(c / 100);
const tone = (n) => (n >= 85 ? 'good' : n >= 60 ? 'mid' : 'bad');
const verdict = (n) => (n >= 85 ? 'In good shape' : n >= 60 ? 'Needs some work' : 'Needs attention');
const contact = () => config.supportEmail ? `<a href="mailto:${esc(config.supportEmail)}">${esc(config.supportEmail)}</a>` : 'the address on your receipt';

export function layout({ title, description = '', body, path, noindex, cls = '', css = '' }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>${description ? `<meta name="description" content="${esc(description)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">` : ''}
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(config.baseUrl + path)}">`}
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="preload" href="/archivo.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/style.css">${css && `<link rel="stylesheet" href="${css}">`}<script defer src="/app.js"></script></head>
<body class="${cls}"><header class="top"><a class="logo" href="/"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 17l7 7L27 8" fill="none" stroke="currentColor" stroke-width="6"/></svg>Fixlist</a><nav><a href="/#report">What you get</a><a href="/guides">Free guides</a></nav></header>
<main>${body}</main>
<footer><p>${esc(config.businessName)}</p><nav><a href="/guides">Guides</a><a href="/terms">Terms and refunds</a><a href="/privacy">Privacy</a>${config.supportEmail ? `<a href="mailto:${esc(config.supportEmail)}">Contact</a>` : ''}</nav></footer></body></html>`;
}

const scanForm = (id, error, value = '') => `<form class="scan" method="post" action="/scan"><label for="${id}">Your website address</label><div><input id="${id}" name="url" type="text" inputmode="url" autocapitalize="none" autocomplete="url" spellcheck="false" placeholder="yourbusiness.com" value="${esc(value)}" required maxlength="500"${error ? ` aria-invalid="true" aria-describedby="${id}-e"` : ''}><button>Check my site free</button></div>${error ? `<p class="err" id="${id}-e" role="alert">${esc(error)}</p>` : ''}<p class="wait" role="status" hidden>Checking your site. This usually takes under 20 seconds.</p></form>`;

const clipboard = () => {
  const rows = [['Google can list it', 1], ['Secure connection', 1], ['Search description', 0], ['Tap to call', 0], ['Links work', 1], ['Fits phones', 1]];
  return `<svg class="clip" viewBox="0 0 460 520" role="img" aria-label="An inspection clipboard for a sample website, with four checks passed and two marked for fixing">
<path d="M70 66 L428 34 L460 482 L98 516Z" fill="#c99f00"/><g transform="rotate(-4 230 260)"><rect x="46" y="34" width="350" height="466" rx="16" fill="#8a4b2a"/><path d="M380 34h0a16 16 0 0 1 16 16v434a16 16 0 0 1-16 16z" fill="#6d381d"/><rect x="66" y="66" width="310" height="414" fill="#fff"/><path d="M316 480h60v-60z" fill="#d9dbe0"/><path d="M316 480v-60h60z" fill="#eef0f3"/>
<rect x="146" y="18" width="150" height="54" rx="10" fill="#3b3f48"/><rect x="146" y="18" width="150" height="16" rx="8" fill="#6b717d"/><circle cx="221" cy="28" r="7" fill="#ffd21f"/>
<text x="88" y="112" class="ct">Sample inspection</text><text x="88" y="168" class="cs">72</text><text x="162" y="168" class="cl">out of 100</text>
${rows.map(([t, ok], i) => { const y = 206 + i * 40; return `<path d="M88 ${y + 28}H354" stroke="#d9dbe0"/><text x="88" y="${y + 17}" class="cl">${t}</text>${ok ? `<path d="M322 ${y + 9}l8 9 17-20" fill="none" stroke="#17181c" stroke-width="5"/>` : `<path d="M324 ${y}l20 20m0-20l-20 20" stroke="#d6301f" stroke-width="5"/>`}`; }).join('')}
</g><g transform="rotate(38 380 400)"><rect x="366" y="250" width="26" height="190" fill="#d6301f"/><rect x="383" y="250" width="9" height="190" fill="#a92114"/><path d="M366 440h26l-13 34z" fill="#f0cfa0"/><path d="M374 461h10l-5 13z" fill="#17181c"/><rect x="366" y="232" width="26" height="20" fill="#b9bec8"/></g></svg>`;
};

const fixCard = (r, n) => {
  const c = CHECK_BY_ID[r.id];
  return `<article class="fix ${r.s}"><h3>${n ? `<span class="n">${n}</span>` : ''}${esc(c.problem)}</h3><p class="tags"><b>${r.s === 'fail' ? 'Fix this' : 'Improve this'}</b> ${c.effort}</p>
<h4>What we found</h4><p class="found">${br(r.found)}</p><h4>Why it matters</h4><p>${esc(c.why)}</p><h4>How to fix it</h4><ol>${c.how.map((h) => `<li>${esc(h)}</li>`).join('')}</ol>
${r.fix ? `<div class="code"><div><h4>Copy and paste</h4><button type="button" class="copy">Copy</button></div><pre tabindex="0"><code>${esc(r.fix)}</code></pre></div>` : ''}</article>`;
};

const scoreHead = (r, label) => `<section class="score ${tone(r.score)}"><div><p>${label}</p><h1>${esc(r.host)}</h1><p>${verdict(r.score)}. Checked ${date(r.checkedAt)}.</p></div><p class="big"><b>${r.score}</b> out of 100</p></section>
<section class="cats">${r.categories.filter((c) => c.score != null).map((c) => `<div><span>${CATEGORIES[c.id]}</span><b>${c.score}</b><i class="${tone(c.score)}"><u style="width:${c.score}%"></u></i></div>`).join('')}</section>`;

export const home = ({ error, value } = {}) => layout({
  title: 'Fixlist: find out what is wrong with your website', path: '/', cls: 'home',
  description: `Enter your website address for a free score out of 100. Unlock a plain-English fix list with copy-and-paste fixes for ${price}.`,
  body: `<section class="hero"><div><h1>Find out what your website is getting wrong</h1><p>We run ${CHECKS.length} checks and give you a score in seconds. The score is free, with no sign-up.</p>${scanForm('url', error, value)}</div>${clipboard()}</section>
<section class="band" id="report"><h2>A fix list written for the owner, not the developer</h2><div class="two"><div><p class="lead">The full report costs ${price} once. There is no subscription, and it opens as soon as you have paid.</p><ul class="ticks"><li>Every problem we found, most important first</li><li>What we saw on your page, not general advice</li><li>Steps you can follow yourself</li><li>Copy-and-paste code where it helps</li><li>A private link you can forward, or save as a PDF</li></ul></div>
<div class="sample"><p class="note">Example from a report</p>${fixCard({ id: 'tap-to-call', s: 'warn', found: '555 010 0199 appears as plain text.', fix: '<a href="tel:5550100199">555 010 0199</a>' })}</div></div></section>
<section class="band dark"><h2>What we check</h2><div class="cols">${Object.entries(CATEGORIES).map(([k, n]) => `<div><h3>${n}</h3><ul>${CHECKS.filter((c) => c.cat === k).map((c) => `<li><a href="/guides/${c.id}">${c.name}</a></li>`).join('')}</ul></div>`).join('')}</div></section>
<section class="band"><h2>Good to know</h2><div class="faq"><div><h3>Will this put me at the top of Google?</h3><p>Nobody can promise that. The report removes known obstacles, but ranking also depends on your competitors, your content and time.</p></div><div><h3>Do you need my password?</h3><p>No. We only read what any visitor can see, and we never change your site.</p></div><div><h3>Which page do you check?</h3><p>The address you enter, plus up to 15 of its links to your own site. Checks are automated, so some things still need a human eye.</p></div><div><h3>What if it is not useful?</h3><p>Write to us within 14 days and we will refund you.</p></div></div></section>
<section class="band yellow"><h2>Check your site now</h2>${scanForm('url2')}</section>`,
});

export function scanPage(scan, { canceled, open }) {
  const r = scan.result, [first, ...rest] = r.issues, n = r.issues.length;
  const body = !n ? `${scoreHead(r, 'Your free score')}<section class="band"><h2>We found nothing to fix</h2><p class="lead">Every check that applies to this page passed, so there is no report to sell you.</p><p><a href="/">Check another page</a></p></section>`
    : `${scoreHead(r, 'Your free score')}<section class="band"><div class="paywall"><div><h2>${n === 1 ? 'We found 1 thing to fix' : `We found ${n} things to fix`}</h2><p>Here is the most important one, free.</p>${fixCard(first, 1)}</div>
<aside class="buy">${canceled ? '<p class="note">Payment canceled. You have not been charged.</p>' : ''}<h2>Get the full fix list</h2><p class="price">${price} <small>one payment</small></p><ul class="ticks"><li>${n === 1 ? 'The fix above' : `All ${n} fixes`}, in order of importance</li><li>What we found and how to fix it</li><li>${r.issues.filter((i) => i.fix).length} with copy-and-paste code</li><li>Opens as soon as you have paid</li></ul>
${open ? `<form method="post" action="/checkout"><input type="hidden" name="scan" value="${esc(scan.id)}"><button>${config.demo ? 'Unlock (demo, no payment)' : 'Unlock my report'}</button></form><p class="small">${config.demo ? 'Demo mode: nothing is charged.' : 'Secure payment by Stripe. Refund within 14 days if it is not useful.'}</p>` : '<p class="note">Payments are not switched on yet. Please come back soon.</p>'}</aside></div>
${rest.length ? `<h2>Also on your list</h2><ul class="locked">${rest.map((i) => `<li class="${i.s}"><span>${esc(CHECK_BY_ID[i.id].problem)}</span><b>${i.s === 'fail' ? 'Fix this' : 'Improve this'}</b></li>`).join('')}</ul>` : ''}</section>`;
  return layout({ title: `${r.host} scored ${r.score}`, noindex: true, body });
}

export function reportPage(scan) {
  const r = scan.result, groups = [['Fix these first', 'fail'], ['Then improve these', 'warn']];
  let n = 0;
  return layout({ title: `Website report for ${r.host}`, noindex: true, cls: 'report', body: `${scoreHead(r, 'Your full report')}
<section class="band"><div class="bar"><p>Bookmark this page. The link is private, and anyone you send it to can read it.</p><button type="button" class="print">Save as PDF or print</button></div>
${groups.map(([t, s]) => { const list = r.issues.filter((i) => i.s === s); return list.length ? `<h2>${t}</h2><div class="fixes">${list.map((i) => fixCard(i, ++n)).join('')}</div>` : ''; }).join('')}
<h2>Already working</h2><ul class="passed">${r.passed.map((p) => `<li><b>${esc(CHECK_BY_ID[p.id].name)}</b><span>${br(p.found)}</span></li>`).join('')}</ul>
${r.skipped.length ? `<h2>Did not apply</h2><ul class="passed na">${r.skipped.map((p) => `<li><b>${esc(CHECK_BY_ID[p.id].name)}</b><span>${br(p.found)}</span></li>`).join('')}</ul>` : ''}
<p class="small">Text in [square brackets] is for you to fill in. Keep a backup before you change your site. Page checked: ${esc(r.url)}. Questions? Write to ${contact()}.</p></section>` });
}

export const guides = () => layout({ title: 'Free website fix guides | Fixlist', path: '/guides', description: 'Short, plain-English guides to fixing common website problems yourself.',
  body: `<section class="band"><h1>Free website fix guides</h1><p class="lead">One common problem per page, with steps you can follow yourself.</p>${Object.entries(CATEGORIES).map(([k, n]) => `<h2>${n}</h2><ul class="guides">${CHECKS.filter((c) => c.cat === k).map((c) => `<li><a href="/guides/${c.id}">${c.problem}</a></li>`).join('')}</ul>`).join('')}</section>` });

export const guide = (c) => layout({ title: `${c.problem}: how to fix it`, path: `/guides/${c.id}`, description: c.why.slice(0, 158),
  body: `<section class="band narrow"><p><a href="/guides">All guides</a></p><h1>${c.problem}</h1><p class="lead">${esc(c.why)}</p><h2>How to fix it</h2><ol>${c.how.map((h) => `<li>${esc(h)}</li>`).join('')}</ol></section><section class="band yellow"><h2>Does your site have this problem?</h2>${scanForm('url')}</section>` });

export const message = (title, text, extra = '') => layout({ title, noindex: true, body: `<section class="band narrow"><h1>${esc(title)}</h1><p class="lead">${esc(text)}</p>${extra || '<p><a href="/">Back to the start</a></p>'}</section>` });
export const waiting = () => message('Your payment is still processing', 'Your bank has not confirmed it yet. Refresh this page in a moment. We will also email your report link once the payment clears.', '<p><a href="">Refresh</a></p>');

export const terms = () => layout({ title: 'Terms and refunds | Fixlist', path: '/terms', body: `<section class="band narrow"><h1>Terms and refunds</h1><p>This service is run by ${esc(config.businessName)}. Contact: ${contact()}.</p>
<h2>What you buy</h2><p>One automated report about one web page, as it was when we checked it. It opens in your browser straight after payment.</p><h2>Refunds</h2><p>If the report is not useful to you, write to us within 14 days of paying and we will refund the full price.</p><h2>What we do not promise</h2><p>The report is general guidance from automated checks. It can miss things or get them wrong. We do not promise search rankings, sales, or compliance with any law. You are responsible for changes you make to your site, so keep a backup.</p><h2>Fair use</h2><p>Only check sites you own or have a good reason to check. Do not use this service to overload or attack a site.</p></section>` });
export const privacy = () => layout({ title: 'Privacy | Fixlist', path: '/privacy', body: `<section class="band narrow"><h1>Privacy</h1><p>${esc(config.businessName)} runs this service. Contact: ${contact()}.</p>
<h2>What we keep</h2><p>The web address you enter and the result, which we delete after 30 days unless a report was bought. For buyers, we also keep the email address, amount and report so that the link keeps working.</p><h2>Who else is involved</h2><p>Stripe takes the payment, and we never see your card number. Resend sends your report email. Our hosting company stores the data.</p><h2>Cookies and tracking</h2><p>We set no cookies and use no analytics or advertising trackers. We hold your IP address in memory for up to an hour to stop abuse.</p><h2>Your choices</h2><p>Write to us to see or delete your data.</p></section>` });

const SAMPLES = [
  ['cafe', 'cup', 720, 747, 'A paper cup of karak, still frothing', 'Gulmohar Cafeteria', 'كافتيريا جلمهار', 'A karak shop. Tap the menu and your order is written on the slip.'],
  ['repairs', 'spanners', 683, 1024, 'A drawer full of old spanners', 'Blue Spanner', 'المفتاح الأزرق', 'Home repairs. Say what’s gone wrong and get something to try before you pay.'],
  ['salon', 'hand-1', 733, 1024, 'Two hands covered in dark bridal henna', 'Khait', 'خيط', 'A ladies’ salon. Choose your henna from the book on the front table.'],
];
export const samples = () => layout({ title: 'Three websites to look at', path: '/samples', noindex: true, css: '/samples/index.css', cls: 'samples', body: `<section class="band"><h1>Three websites to look at</h1><p class="lead">The businesses are made up. The ordering is real: it opens WhatsApp with the message already written. All three are in English and Arabic.</p></section>
<ul class="shops">${SAMPLES.map(([id, img, w, h, alt, en, ar, text]) => `<li class="${id}"><a href="/samples/${id}/"><img src="/samples/${id}/photos/${img}.webp" width="${w}" height="${h}" alt="${alt}"><b>${en} <span lang="ar">${ar}</span></b><span>${text}</span></a></li>`).join('')}</ul>
<p class="thanks">Photos, cropped, by <a href="https://www.flickr.com/photos/vrysxy/8636757389">Vrysxy</a>, <a href="https://www.flickr.com/photos/benhosking/7736646338">Ben Hosking</a> and <a href="https://www.flickr.com/photos/28391140@N03/5844543615/">ChiLam Ly</a>, <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>.</p>` });

export const admin = (s) => layout({ title: 'Your sales', noindex: true, body: `<section class="band"><h1>Your sales</h1>${config.demo ? '<p class="note">Demo mode is on. These orders are not real money.</p>' : ''}<div class="stats">
<div><b>${s.month.map((m) => money(m.total, m.currency)).join(' + ') || money(0, config.currency)}</b>last 30 days, before fees and refunds</div><div><b>${s.revenue.map((m) => money(m.total, m.currency)).join(' + ') || money(0, config.currency)}</b>all time</div><div><b>${s.month.reduce((a, m) => a + m.n, 0)} of ${s.scans30}</b>checks that led to a sale, last 30 days</div><div><b>${s.stuck}</b>report emails not sent yet</div></div>
<div class="scroll"><table><thead><tr><th>Date</th><th>Site</th><th>Buyer</th><th>Paid</th><th>Email</th></tr></thead><tbody>${s.orders.map((o) => `<tr><td>${date(o.created_at)}</td><td><a href="/report/${o.token}">${esc(o.host)}</a></td><td>${esc(o.email)}</td><td>${money(o.amount, o.currency)}</td><td>${esc(o.email_status)}${o.email_error ? `: ${esc(o.email_error)}` : ''}</td></tr>`).join('') || '<tr><td colspan="5">No sales yet.</td></tr>'}</tbody></table></div></section>` });
