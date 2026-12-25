import { config, price } from './config.js';
import { CHECKS, CHECK_BY_ID, CATEGORIES } from './checks.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const br = (s) => esc(s).replace(/\n/g, '<br>');
const date = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const money = (c, cur) => new Intl.NumberFormat('en', { style: 'currency', currency: cur }).format(c / 100);
// The score is how far the shop's shutter is up, so say what that means for someone walking in.
const height = (n) => n >= 97 ? 'The shutter’s all the way up. Customers can walk straight in.'
  : n >= 85 ? 'The shutter’s nearly all the way up. Tall customers have to mind their heads.'
    : n >= 65 ? 'The shutter’s most of the way up. Customers have to duck to get in.'
      : n >= 40 ? 'The shutter’s about halfway up. Customers have to bend right down to get in.'
        : 'The shutter’s hardly up at all. Most customers will think you’re closed.';
// The picture WhatsApp shows with a result: there is one for every ten points.
const picture = (n) => `/img/share-${Math.round(n / 10) * 10}.jpg`;
const EFFORT = { Quick: 'A quick job', 'Some work': 'Takes some work', 'Needs a developer': 'A job for a developer' };
// Each part of the check has its own shutter, on the homepage and in every result.
const SHUTTER = { search: 'blue', trust: 'steel', speed: 'berry', customers: 'white', access: 'black' };
const contact = () => config.supportEmail ? `<a href="mailto:${esc(config.supportEmail)}">${esc(config.supportEmail)}</a>` : 'the address on your receipt';

export function layout({ title, description = '', body, path, noindex, cls = '', css = '', head = '', image = '/share.jpg' }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>${description ? `<meta name="description" content="${esc(description)}">` : ''}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description || 'A free check of any website, in about 20 seconds.')}"><meta property="og:image" content="${esc(config.baseUrl + image)}"><meta name="twitter:card" content="summary_large_image">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(config.baseUrl + path)}"><meta property="og:url" content="${esc(config.baseUrl + path)}">`}
<meta name="theme-color" content="#c2c7c3"><link rel="icon" href="/icon.svg" type="image/svg+xml">${['archivo', 'stick-no-bills'].map((f) => `<link rel="preload" href="/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join('')}<link rel="stylesheet" href="/style.css">${css && `<link rel="stylesheet" href="${css}">`}<script defer src="/app.js"></script>${head}</head>
<body class="${cls}"><header class="top"><a class="logo" href="/"><svg viewBox="0 0 30 30" aria-hidden="true"><path fill="#fbbd2e" d="M0 0h30v30H0z"/><path fill="#8e3d5c" d="M0 0h30v17H0z"/><path stroke="#5c2039" stroke-width="1.6" d="M0 4.6h30M0 8.8h30M0 13h30M0 17h30"/></svg>Fixlist</a><nav aria-label="Main"><a href="/#checks">What we check</a><a href="/#list">The ${price} list</a><a href="/guides">Free guides</a></nav></header>
<main>${body}</main>
<footer><div><p>${esc(config.businessName)}</p><nav aria-label="Small print"><a href="/guides">Free guides</a><a href="/terms">Terms and refunds</a><a href="/privacy">Privacy</a>${config.supportEmail ? `<a href="mailto:${esc(config.supportEmail)}">Contact</a>` : ''}</nav></div>
<p class="credits">Photos: the red shutter by <a href="https://www.flickr.com/photos/andrewlorente/8685306958">Andrew Lorente</a>, the shop behind it by <a href="https://www.flickr.com/photos/alper/11336996446">Alper Çuğun</a>, the painted door frame by <a href="https://www.flickr.com/photos/bburky_/11569775163">Blake Burkhart</a>, the other shutters by <a href="https://www.flickr.com/photos/paul_chu/3009350660">a paulchu shot</a>, <a href="https://www.flickr.com/photos/drongo3/5805986617">Jeff Drongowski</a>, <a href="https://www.flickr.com/photos/mujitra/4225034509">MIKI Yoshihito</a> and <a href="https://www.flickr.com/photos/bixentro/3094365589">bixentro</a>, the karak by <a href="https://www.flickr.com/photos/vrysxy/8636757389">Vrysxy</a>. All <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>, cropped and edited.</p></footer></body></html>`;
}

// The shop sign is the form: whatever you type is lettered on it.
const sign = (id, error, value = '') => `<form class="sign scan" method="post" action="/scan"><label for="${id}">Your website address</label><input id="${id}" name="url" type="text" inputmode="url" autocapitalize="none" autocomplete="url" spellcheck="false" placeholder="yourshop.com" value="${esc(value)}" required maxlength="500" data-fit${error ? ` aria-invalid="true" aria-describedby="${id}-e"` : ''}><button>Check it free</button>${error ? `<p class="err" id="${id}-e" role="alert">${esc(error)}</p>` : ''}</form>`;

// A closed shop with words painted on its shutter. Sending the form lifts the shutter a little.
const front = ({ id = 'url', tag = 'h2', paint, note = '', error, value }) => `<section class="front${tag === 'h2' ? ' low' : ''}"><div class="door"><div class="inside"><p class="wait" role="status" hidden>We’re in. Looking around usually takes under 20 seconds.</p></div><div class="curtain"><div class="paint"><${tag}>${paint}</${tag}>${note && `<p class="notice">${note}</p>`}</div></div></div>${sign(id, error, value)}<div class="ground"></div></section>`;

// Page titles are painted on a shutter that is already up.
const mast = (title, under = '') => `<section class="mast curtain"><div class="paint"><h1>${title}</h1></div></section>${under}`;

const fixCard = (r, n) => {
  const c = CHECK_BY_ID[r.id];
  return `<article class="fix ${r.s}">${n ? `<p class="n">${n}</p>` : ''}<div><h3>${esc(c.problem)}</h3><p class="tags"><b>${r.s === 'fail' ? 'Fix this' : 'Improve this'}</b> ${EFFORT[c.effort]}</p>
<h4>What we found</h4><p class="found">${br(r.found)}</p><h4>Why it matters</h4><p>${esc(c.why)}</p><h4>How to fix it</h4><ol>${c.how.map((h) => `<li>${esc(h)}</li>`).join('')}</ol>
${r.fix ? `<div class="code"><div><h4>Copy and paste</h4><button type="button" class="copy">Copy</button></div><pre tabindex="0"><code>${esc(r.fix)}</code></pre></div>` : ''}</div></article>`;
};

// The result: the shop's name on the sign, and its shutter as far up as the score, against a painted scale.
const scoreHead = (r, label) => `<section class="front result"><div class="sign"><p>${label}</p><h1 data-fit style="--n:${r.host.length}">${esc(r.host)}</h1></div>
<div class="shop" style="--up:${r.score / 100}"><div class="door"><div class="inside"></div><div class="curtain"></div></div><div class="scale" aria-hidden="true">${[0, 25, 50, 75, 100].filter((t) => Math.abs(t - r.score) > 7).map((t) => `<i style="--at:${t}">${t}</i>`).join('')}<b style="--at:${r.score}">${r.score}</b></div>
<div class="pillar"><p class="big"><b>${r.score}</b> out of 100</p><p>${height(r.score)}</p><p class="when">Checked on ${date(r.checkedAt)}.</p></div></div><div class="ground"></div></section>
<section class="parts"><h2>How each part did</h2><ul>${r.categories.filter((c) => c.score != null).map((c) => `<li><h3>${CATEGORIES[c.id]}</h3><div class="door ${SHUTTER[c.id]}" style="--up:${c.score / 100}" aria-hidden="true"><div class="curtain"></div></div><p><b>${c.score}</b> <span>out of 100</span></p></li>`).join('')}</ul></section>`;

const shop = (cat) => {
  const list = CHECKS.filter((c) => c.cat === cat);
  return `<details class="${SHUTTER[cat]}" open><summary><span data-fit>${CATEGORIES[cat]}</span></summary><ul>${list.map((c) => `<li><a href="/guides/${c.id}">${c.name}</a></li>`).join('')}</ul></details>`;
};

const SHOP_DATA = () => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Fixlist', url: config.baseUrl, description: 'Checks a small business website and lists what to fix.', applicationCategory: 'BusinessApplication', operatingSystem: 'Any', offers: [{ '@type': 'Offer', name: 'Website score', price: '0', priceCurrency: config.currency.toUpperCase() }, { '@type': 'Offer', name: 'Full fix list', price: String(config.priceCents / 100), priceCurrency: config.currency.toUpperCase() }] }).replace(/</g, '\\u003c')}</script>`;

// The example is what the check really says about a page with none of these settings.
const EXAMPLE = { id: 'share-preview', ...CHECK_BY_ID['share-preview'].run({ meta: () => '', title: 'Gulmohar Cafeteria, Al Karama', origin: 'https://gulmohar.example', url: 'https://gulmohar.example/' }) };

export const home = ({ error, value, open = true } = {}) => layout({
  title: 'Fixlist: what’s wrong with your website?', path: '/', cls: 'home', head: SHOP_DATA(),
  description: `Type in your website address and get a free score out of 100. If you want it, the full list of what to fix and how costs ${price}.`,
  body: `${front({ tag: 'h1', paint: 'What’s wrong with your website?', error, value, note: `Put the address on the sign. We’ll go in like a customer, look at ${CHECKS.length} things and tell you what we find. It’s free, and you don’t have to sign up.` })}
<section class="band pitch" id="list"><div class="say"><h2>The score is free. The list costs ${price}.</h2><div><p>The score tells you how bad things are. The list tells you what to do about it: what to fix first, what we saw on your page, and the steps to put it right.</p><p>You pay once, and it opens straight away. You can print it, or send it to whoever looks after your website. If it’s no use to you, write to us within 14 days and you’ll get your money back.</p>${open ? '' : '<p class="closed">We’re still setting up payments, so you can’t buy the list yet. The free score works now.</p>'}</div></div>
<div class="eg"><h3>One line from a list</h3><figure><figcaption>A customer sends your website to a friend. This is all the friend sees:</figcaption><div class="chat"><p>Try this place <u>gulmohar.example</u></p></div></figure>
<figure><figcaption>The same message, after the fix:</figcaption><div class="chat"><div class="card"><img src="/img/karak.webp" width="520" height="272" alt="A paper cup of frothy karak tea" loading="lazy"><p><b>Gulmohar Cafeteria, Al Karama</b>Karak for 2 dirhams. Order on WhatsApp and collect it hot.</p></div><p>Try this place <u>gulmohar.example</u></p></div></figure></div>
${fixCard(EXAMPLE)}</section>
<section class="street" id="checks"><div class="over"><h2>The ${CHECKS.length} things we look at</h2><p>Each one has its own free guide. If you’ve got the time, you can fix your website from those and never pay us.</p></div><div class="row">${Object.keys(CATEGORIES).map(shop).join('')}</div><div class="ground"></div></section>
<section class="band ask"><h2>Before you ask</h2><div><h3>Will this put me at the top of Google?</h3><p>No. Nobody can promise that, so be careful with anyone who does. The list clears away things that hold you back. The rest depends on your competitors, what you write, and time.</p></div><div><h3>Do you need my password?</h3><p>No. We only see what any visitor sees, and we can’t change anything on your website.</p></div><div><h3>Do you check every page?</h3><p>Just the one you type in, and up to 15 of its links to your other pages. A computer does the checking, so it won’t notice blurry photos or last year’s prices. Have a look for those yourself.</p></div><div><h3>I’m not technical. Will I understand it?</h3><p>Most of it, yes. Each fix says whether it’s a quick job or one for a developer. For those, forward the list and let them get on with it.</p></div></section>
${front({ id: 'url2', paint: 'Go on, have a look.' })}`,
});

export function scanPage(scan, { canceled, open }) {
  const r = scan.result, [first, ...rest] = r.issues, n = r.issues.length, code = r.issues.filter((i) => i.fix).length;
  const body = !n ? `${scoreHead(r, 'Your free score')}<section class="band narrow"><h2>There’s nothing to fix</h2><p class="lead">Your page passed everything that applies to it, so we’ve got nothing to sell you. Well done.</p><p><a href="/">Check another page</a></p></section>`
    : `${scoreHead(r, 'Your free score')}<section class="band free"><div><h2>${n === 1 ? 'We found one thing to fix' : `We found ${n} things to fix`}</h2><p class="lead">${n === 1 ? 'Here’s how, free.' : 'Here’s the most important one, free.'}</p>${fixCard(first, 1)}</div>
${rest.length ? `<div class="rest"><h2>${rest.length === 1 ? 'The other one' : `The other ${rest.length}`}</h2><ul>${rest.map((i) => `<li class="${i.s}"><span>${esc(CHECK_BY_ID[i.id].problem)}</span><b>${i.s === 'fail' ? 'Fix this' : 'Improve this'}</b></li>`).join('')}</ul></div>` : ''}
<aside class="buy curtain"><div class="paint"><h2>${price}</h2><p class="notice">${canceled ? '<b>You stopped the payment, so nothing was charged.</b> ' : ''}Get the full fix list: ${n === 1 ? 'the one thing' : `all ${n} things`} in order, with what we found, how to fix it${code ? ` and ready-made code for ${code} of them` : ''}. You pay once.</p>
${open ? `<form method="post" action="/checkout"><input type="hidden" name="scan" value="${esc(scan.id)}"><button>${config.demo ? 'Open the list (demo, no payment)' : `Pay ${price} and open the list`}</button></form><p class="notice small">${config.demo ? 'This is a demo, so nothing is charged.' : 'Stripe takes the payment, and we never see your card. If the list is no use to you, ask for your money back within 14 days.'}</p>` : '<p class="notice">We’re still setting up payments, so this one stays shut for now. Please come back soon.</p>'}</div></aside></section>`;
  return layout({ title: `${r.host} scored ${r.score} out of 100`, description: `${height(r.score)} ${n === 1 ? 'One thing' : `${n || 'No'} things`} to fix.`, image: picture(r.score), noindex: true, body });
}

export function reportPage(scan) {
  const r = scan.result, groups = [['Fix these first', 'fail'], ['Then these, when you have time', 'warn']];
  const plain = (title, list) => list.length ? `<h2>${title}</h2><ul class="plain">${list.map((p) => `<li><b>${esc(CHECK_BY_ID[p.id].name)}</b><span>${br(p.found)}</span></li>`).join('')}</ul>` : '';
  let n = 0;
  return layout({ title: `Fix list for ${r.host}`, description: `Scored ${r.score} out of 100. ${r.issues.length} things to fix, and how.`, image: picture(r.score), noindex: true, cls: 'report', body: `${scoreHead(r, 'Your full fix list')}
<section class="band"><div class="bar"><p>Bookmark this page. Anyone who has the link can read it, so only send it to people who help with your website.</p><button type="button" class="print">Print it or save a PDF</button></div>
${groups.map(([t, s]) => { const list = r.issues.filter((i) => i.s === s); return list.length ? `<h2>${t}</h2>${list.map((i) => fixCard(i, ++n)).join('')}` : ''; }).join('')}
${plain('Already fine', r.passed)}${plain('Didn’t apply to your page', r.skipped)}
<p class="small">Words in [square brackets] are for you to fill in. Keep a backup before you change your website. We checked ${esc(r.url)}. Questions? Write to ${contact()}.</p></section>` });
}

export const guides = () => layout({ title: 'Free guides to fixing your website | Fixlist', path: '/guides', description: `${CHECKS.length} common website problems, one page each, with steps you can follow yourself.`,
  body: `${mast('Fix it yourself')}<section class="band"><p class="lead">These are the ${CHECKS.length} problems we look for, one page each, with steps you can follow yourself. They’re free.</p><div class="shelf">${Object.entries(CATEGORIES).map(([k, n]) => `<div><h2>${n}</h2><ul>${CHECKS.filter((c) => c.cat === k).map((c) => `<li><a href="/guides/${c.id}">${c.problem}</a></li>`).join('')}</ul></div>`).join('')}</div></section>` });

export const guide = (c) => {
  const same = CHECKS.filter((x) => x.cat === c.cat && x !== c);
  return layout({ title: `${c.problem}: how to fix it`, path: `/guides/${c.id}`, description: c.why.slice(0, 158),
    body: `${mast(c.problem)}<section class="band narrow"><p class="lead">${esc(c.why)}</p><h2>How to fix it</h2><ol>${c.how.map((h) => `<li>${esc(h)}</li>`).join('')}</ol><h2>More in “${CATEGORIES[c.cat]}”</h2><ul class="links">${same.map((x) => `<li><a href="/guides/${x.id}">${x.problem}</a></li>`).join('')}</ul><p><a href="/guides">See all ${CHECKS.length} guides</a></p></section>${front({ paint: 'Has your website got this problem?' })}` });
};

export const message = (title, text, extra = '') => layout({ title, noindex: true, body: `${mast(esc(title))}<section class="band narrow"><p class="lead">${esc(text)}</p>${extra || '<p><a href="/">Go to the front page</a></p>'}</section>` });
export const waiting = () => message('Your payment is still processing', 'Your bank hasn’t confirmed it yet. Refresh this page in a minute. We’ll also email you the link to your list once the payment goes through.', '<p><a href="">Refresh the page</a></p>');

export const terms = () => layout({ title: 'Terms and refunds | Fixlist', path: '/terms', body: `${mast('Terms and refunds')}<section class="band narrow"><p>This service is run by ${esc(config.businessName)}. Contact: ${contact()}.</p>
<h2>What you buy</h2><p>One fix list for one web page, as it was when we checked it. It’s made automatically, and it opens in your browser straight after payment.</p><h2>Refunds</h2><p>If the list is no use to you, write to us within 14 days of paying and we’ll refund the full price.</p><h2>What we don’t promise</h2><p>The list is general guidance from automatic checks. It can miss things or get them wrong. We don’t promise search rankings, sales, or compliance with any law. You’re responsible for the changes you make to your website, so keep a backup.</p><h2>Fair use</h2><p>Only check websites you own or have a good reason to check. Don’t use this service to overload or attack a website.</p></section>` });
export const privacy = () => layout({ title: 'Privacy | Fixlist', path: '/privacy', body: `${mast('Privacy')}<section class="band narrow"><p>${esc(config.businessName)} runs this service. Contact: ${contact()}.</p>
<h2>What we keep</h2><p>The web address you type in and the result. We delete both after 30 days unless someone bought the list. For buyers, we also keep the email address, the amount and the list, so that the link keeps working.</p><h2>Who else is involved</h2><p>Stripe takes the payment, and we never see your card number. Resend sends the email with your link. Our hosting company stores the data.</p><h2>Cookies and tracking</h2><p>We set no cookies, and we use no analytics or advertising trackers. We hold your IP address in memory for up to an hour to stop abuse.</p><h2>Your choices</h2><p>Write to us to see or delete your data.</p></section>` });

const SAMPLES = [
  ['cafe', 'cup', 720, 747, 'A paper cup of karak, still frothing', 'Gulmohar Cafeteria', 'كافتيريا جلمهار', 'A karak shop. Tap the menu and your order is written on the slip.'],
  ['repairs', 'spanners', 683, 1024, 'A drawer full of old spanners', 'Blue Spanner', 'المفتاح الأزرق', 'Home repairs. Say what’s gone wrong and get something to try before you pay.'],
  ['salon', 'hand-1', 733, 1024, 'Two hands covered in dark bridal henna', 'Khait', 'خيط', 'A ladies’ salon. Choose your henna from the book on the front table.'],
];
export const samples = () => layout({ title: 'Three websites to look at', path: '/samples', noindex: true, css: '/samples/index.css', cls: 'samples', body: `<section class="band"><h1>Three websites to look at</h1><p class="lead">The businesses are made up. The ordering is real: it opens WhatsApp with the message already written. All three are in English and Arabic.</p></section>
<ul class="shops">${SAMPLES.map(([id, img, w, h, alt, en, ar, text]) => `<li class="${id}"><a href="/samples/${id}/"><img src="/samples/${id}/photos/${img}.webp" width="${w}" height="${h}" alt="${alt}"><b>${en} <span lang="ar">${ar}</span></b><span>${text}</span></a></li>`).join('')}</ul>
<p class="thanks">Photos, cropped, by <a href="https://www.flickr.com/photos/vrysxy/8636757389">Vrysxy</a>, <a href="https://www.flickr.com/photos/benhosking/7736646338">Ben Hosking</a> and <a href="https://www.flickr.com/photos/28391140@N03/5844543615/">ChiLam Ly</a>, <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>.</p>` });

export const admin = (s) => layout({ title: 'Your sales', noindex: true, body: `${mast('Your sales')}<section class="band">${config.demo ? '<p class="closed">Demo mode is on. These orders are not real money.</p>' : ''}<div class="stats">
<div><b>${s.month.map((m) => money(m.total, m.currency)).join(' + ') || money(0, config.currency)}</b>last 30 days, before fees and refunds</div><div><b>${s.revenue.map((m) => money(m.total, m.currency)).join(' + ') || money(0, config.currency)}</b>all time</div><div><b>${s.month.reduce((a, m) => a + m.n, 0)} of ${s.scans30}</b>checks that led to a sale, last 30 days</div><div><b>${s.stuck}</b>report emails not sent yet</div></div>
<div class="scroll"><table><thead><tr><th>Date</th><th>Site</th><th>Buyer</th><th>Paid</th><th>Email</th></tr></thead><tbody>${s.orders.map((o) => `<tr><td>${date(o.created_at)}</td><td><a href="/report/${o.token}">${esc(o.host)}</a></td><td>${esc(o.email)}</td><td>${money(o.amount, o.currency)}</td><td>${esc(o.email_status)}${o.email_error ? `: ${esc(o.email_error)}` : ''}</td></tr>`).join('') || '<tr><td colspan="5">No sales yet.</td></tr>'}</tbody></table></div></section>` });
