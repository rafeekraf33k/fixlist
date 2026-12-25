import * as cheerio from 'cheerio';
import { safeFetch, FetchError } from './fetcher.js';
import { CHECKS, CATEGORIES } from './checks.js';

const VALUE = { pass: 1, warn: 0.5, fail: 0 };
const MAX_LINKS = 15;

// True when robots.txt shuts Google out of the whole site.
export function robotsBlocksAll(txt) {
  const groups = [];
  let cur = null, lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === 'user-agent') {
      if (!lastWasAgent) groups.push((cur = { agents: [], rules: [] }));
      cur.agents.push(m[2].toLowerCase());
      lastWasAgent = true;
    } else if (k === 'allow' || k === 'disallow') {
      cur?.rules.push([k, m[2]]);
      lastWasAgent = false;
    }
  }
  const pick = (a) => groups.filter((g) => g.agents.includes(a));
  const use = pick('googlebot').length ? pick('googlebot') : pick('*');
  const rules = use.flatMap((g) => g.rules);
  const all = (v) => v === '/' || v === '/*';
  return rules.some(([k, v]) => k === 'disallow' && all(v)) && !rules.some(([k, v]) => k === 'allow' && (all(v) || v === '/$'));
}

function scoreOf(results) {
  let got = 0, max = 0;
  for (const r of results) if (r.s !== 'na') { got += r.weight * VALUE[r.s]; max += r.weight; }
  return max ? Math.round((got / max) * 100) : null;
}

export async function audit(startUrl, { fetcher = safeFetch, userAgent = 'FixlistBot/1.0' } = {}) {
  const get = (u, o = {}) => fetcher(u, { userAgent, ...o });
  const quiet = (u, o) => get(u, { timeout: 6000, ...o }).catch(() => null);

  let page;
  try {
    page = await get(startUrl);
  } catch (e) {
    if (e instanceof FetchError) throw e;
    // Certificates and refused connections are common on small sites: try http before giving up.
    page = startUrl.startsWith('https:') ? await quiet(startUrl.replace(/^https:/, 'http:'), { timeout: 10_000 }) : null;
    if (!page) throw new FetchError('We couldn’t find that website. Check the spelling and try again.');
  }
  if (page.status < 200 || page.status > 299)
    throw new FetchError(`That website answered with an error (${page.status}), so we couldn’t check it. Some websites don’t let automatic visitors in.`);
  if (!/html/i.test(page.headers['content-type'] || 'text/html')) throw new FetchError('That address is a file, not a web page. Try the address of your front page.');

  const $ = cheerio.load(page.body);
  const url = page.url, { origin, hostname, host } = new URL(url);
  const clean = (s) => s.replace(/\s+/g, ' ').trim();
  const text = (e) => clean($(e).text());
  const metas = {};
  $('meta').each((_, e) => {
    const k = (e.attribs.name || e.attribs.property || '').toLowerCase();
    if (k && !(k in metas)) metas[k] = clean(e.attribs.content || '');
  });
  const meta = (n) => metas[n] || '';
  const visible = $('body').clone();
  visible.find('script,style,noscript,template,svg').remove();
  // Block ends become spaces, so neighbouring words are not glued together.
  const bodyText = clean(cheerio.load((visible.html() || '').replace(/<\/?[a-z][^>]*>/gi, ' $& ')).text());

  // Bot checks and "please wait" screens arrive as normal pages. Scoring one would
  // tell the owner false things about their real site, and could sell a wrong report.
  const wordCount = bodyText ? bodyText.split(' ').length : 0;
  const challenge = /sgcaptcha|cf-chl|challenge-platform\/h\/|cf_chl_opt|_Incapsula_Resource|ddos-guard|aws-waf-token/i.test(page.body) && wordCount < 80;
  const nearlyEmpty = wordCount < 40 && (/noindex/i.test(meta('robots')) || $('meta[http-equiv="refresh" i]').length > 0);
  if (page.status === 202 || challenge || nearlyEmpty)
    throw new FetchError('That website showed us a security page instead of the real one, so we can’t give it a fair score.');

  const links = new Set();
  $('a[href]').each((_, e) => {
    try {
      const l = new URL(e.attribs.href, url);
      l.hash = '';
      // Cloudflare rewrites email links to /cdn-cgi/ addresses that only work in a browser.
      if (l.host === host && !l.pathname.startsWith('/cdn-cgi/') && /^https?:$/.test(l.protocol) && l.href !== url && !/logout|signout|delete|remove|add-to-cart|unsubscribe/i.test(l.href)) links.add(l.href);
    } catch { /* unreadable link */ }
  });
  const toTest = [...links].slice(0, MAX_LINKS);
  const broken = [];
  const queue = [...toTest];
  const worker = async () => {
    for (let l; (l = queue.shift()); ) {
      let r = await quiet(l, { maxBytes: 0 });
      // A page that crashes counts only if it crashes twice. 503 often means "come back later", so it never does.
      const crashed = () => r && r.status >= 500 && r.status !== 503;
      if (crashed()) { await new Promise((done) => setTimeout(done, 1000)); r = await quiet(l, { maxBytes: 0 }); }
      if (r && (r.status === 404 || r.status === 410)) broken.push(`${l} (${r.status}, page not found)`);
      else if (crashed()) broken.push(`${l} (${r.status}, the page crashes)`);
    }
  };

  const [robots, favicon, httpPage] = await Promise.all([
    quiet(origin + '/robots.txt', { maxBytes: 600_000 }),
    quiet(origin + '/favicon.ico', { maxBytes: 0 }),
    url.startsWith('https:') ? quiet(`http://${hostname}/`, { maxBytes: 0 }) : null,
    worker(), worker(), worker(), worker(),
  ]);
  const isText = (r) => r && r.status === 200 && !/html/i.test(r.headers['content-type'] || '');
  const robotsTxt = isText(robots) ? robots.body : '';
  let sitemap = robotsTxt.match(/^\s*sitemap\s*:\s*(\S+)/im)?.[1];
  if (!sitemap) {
    for (const p of ['/sitemap.xml', '/sitemap_index.xml']) {
      const r = await quiet(origin + p, { maxBytes: 0 });
      if (isText(r)) { sitemap = origin + p; break; }
    }
  }

  const title = clean($('head > title').first().text() || $('title').first().text());
  const domainName = hostname.replace(/^www\./, '').split('.')[0];
  const ctx = {
    $, url, origin, title, meta, text, bodyText, headers: page.headers, ttfb: page.ttfb,
    words: wordCount,
    bytes: Buffer.byteLength(page.body),
    brand: meta('og:site_name') || domainName[0].toUpperCase() + domainName.slice(1),
    phone: bodyText.match(/(?:\+\d{1,3}[\s.-]?)?\(?\d{3,5}\)?[\s.-]\d{3,4}[\s.-]\d{3,4}\b/)?.[0],
    robotsBlocked: robotsBlocksAll(robotsTxt), sitemap,
    faviconOk: favicon?.status === 200, httpFinal: httpPage?.url ?? null,
    linksChecked: toTest.length, broken,
  };

  const results = CHECKS.map((c) => ({ id: c.id, cat: c.cat, weight: c.weight, ...c.run(ctx) }));
  const cost = (r) => r.weight * (1 - VALUE[r.s]);
  const issues = results.filter((r) => r.s === 'fail' || r.s === 'warn').sort((a, b) => cost(b) - cost(a));
  return {
    url, host: hostname.replace(/^www\./, ''), checkedAt: new Date().toISOString(),
    score: scoreOf(results),
    categories: Object.keys(CATEGORIES).map((k) => ({ id: k, score: scoreOf(results.filter((r) => r.cat === k)) })),
    issues, passed: results.filter((r) => r.s === 'pass'), skipped: results.filter((r) => r.s === 'na'),
  };
}
