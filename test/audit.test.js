import test from 'node:test';
import assert from 'node:assert/strict';
import { audit, robotsBlocksAll } from '../src/audit.js';
import { isPublicIp, normalizeUrl, safeFetch, FetchError } from '../src/fetcher.js';

const site = (pages) => async (url) => {
  const p = pages[url] ?? { status: 404 };
  return { url: p.url || url, status: 200, headers: { 'content-type': 'text/html' }, body: '', ttfb: 100, wireBytes: 0, hops: [], ...p };
};
export const badHtml = `<html><head><title>Home</title></head><body><p>Bob's Plumbing. Call 555 010 0199 <a href="/gone">Offers</a><img src="a.jpg"><input name="q"> © 2015 Bob</p><script>alert(1)</script></body></html>`;
const goodHtml = `<html lang="en"><head><title>Emergency plumber in Springfield | Bob's</title><meta name="description" content="${'Fast friendly plumbing help. '.repeat(4)}"><meta name="viewport" content="width=device-width"><link rel="canonical" href="https://good.test/"><link rel="icon" href="/i.png">
<meta property="og:title" content="a"><meta property="og:description" content="b"><meta property="og:image" content="c"><script type="application/ld+json">{}</script></head><body><h1>Plumber</h1><p>${'word '.repeat(300)}</p><a href="tel:+15550100199">Call</a><a href="/privacy">Privacy</a> © ${new Date().getFullYear()}</body></html>`;
const status = (r, id) => [...r.issues, ...r.passed, ...r.skipped].find((x) => x.id === id).s;

test('a poor page gets the right problems', async () => {
  const r = await audit('https://bad.test/', { fetcher: site({ 'https://bad.test/': { body: badHtml }, 'http://bad.test/': { url: 'http://bad.test/' } }) });
  for (const id of ['page-title', 'meta-description', 'main-heading', 'phone-layout', 'broken-links', 'https-redirect', 'image-descriptions', 'form-labels', 'enough-text']) assert.equal(status(r, id), 'fail', id);
  assert.equal(status(r, 'tap-to-call'), 'warn');
  assert.equal(status(r, 'fresh-year'), 'warn');
  assert.ok(r.score < 50, `score ${r.score}`);
});

test('a good page passes', async () => {
  const h = { 'content-type': 'text/html', 'strict-transport-security': 'x', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' };
  const r = await audit('https://good.test/', { fetcher: site({ 'https://good.test/': { body: goodHtml, headers: h }, 'https://good.test/privacy': {}, 'http://good.test/': { url: 'https://good.test/' }, 'https://good.test/sitemap.xml': { headers: { 'content-type': 'application/xml' } } }) });
  assert.deepEqual(r.issues.map((i) => i.id), []);
  assert.equal(r.score, 100);
});

test('error pages and files are refused, so they are never sold', async () => {
  await assert.rejects(audit('https://x.test/', { fetcher: site({ 'https://x.test/': { status: 403 } }) }), FetchError);
  await assert.rejects(audit('https://x.test/', { fetcher: site({ 'https://x.test/': { headers: { 'content-type': 'application/pdf' } } }) }), FetchError);
});

test('robots.txt rules', () => {
  assert.equal(robotsBlocksAll('User-agent: *\nDisallow: /'), true);
  assert.equal(robotsBlocksAll('User-agent: *\nDisallow: /admin'), false);
  assert.equal(robotsBlocksAll('User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nDisallow:'), false);
  assert.equal(robotsBlocksAll('User-agent: *\nDisallow: /\n\nUser-agent: Googlebot\nAllow: /'), false);
});

test('private addresses cannot be reached', async () => {
  for (const ip of ['127.0.0.1', '10.0.0.1', '169.254.169.254', '192.168.1.1', '::1', '::ffff:127.0.0.1', 'fd00::1', '0.0.0.0']) assert.equal(isPublicIp(ip), false, ip);
  assert.equal(isPublicIp('8.8.8.8'), true);
  for (const u of ['http://127.0.0.1', 'http://2130706433', 'http://0x7f.1', 'http://[::1]/', 'ftp://a.com', 'http://a.com:8080', 'http://u:p@a.com', 'localhost', ''])
    assert.throws(() => normalizeUrl(u), FetchError, u);
  // A name that resolves to a private address is stopped at DNS time.
  await assert.rejects(safeFetch('http://localhost/'), FetchError);
  assert.equal(normalizeUrl(' Example.com '), 'https://example.com/');
});

test('a page that crashes twice is a broken link, a single hiccup is not', async () => {
  const seen = {};
  const fetcher = async (url) => {
    seen[url] = (seen[url] || 0) + 1;
    const status = url.endsWith('/hair') || (url.endsWith('/nails') && seen[url] === 1) ? 500 : url.endsWith('/busy') ? 503 : 200;
    return { url, status, headers: { 'content-type': 'text/html' }, ttfb: 50, hops: [], body: `<html><head><title>Salon</title></head><body>${'word '.repeat(120)}<a href="/hair">Hair</a><a href="/nails">Nails</a><a href="/busy">Busy</a></body></html>` };
  };
  const links = (await audit('https://salon.test/', { fetcher })).issues.find((i) => i.id === 'broken-links');
  assert.match(links.found, /^1 of 3 tested links failed:/);
  assert.match(links.found, /\/hair \(500, the page crashes\)/);
});

test('email links hidden by Cloudflare are not called broken', async () => {
  const body = '<html><body><a href="/cdn-cgi/l/email-protection#ab">[email protected]</a></body></html>';
  const r = await audit('https://cf.test/', { fetcher: site({ 'https://cf.test/': { body } }) });
  assert.equal(status(r, 'broken-links'), 'na');
  assert.equal(status(r, 'easy-contact'), 'pass');
});

test('security and waiting pages are refused, not scored', async () => {
  const refuse = (page) => assert.rejects(audit('https://w.test/', { fetcher: site({ 'https://w.test/': page }) }), /security page/);
  await refuse({ status: 202, body: '<html><head><meta name="robots" content="noindex"></head><body></body></html>' });
  await refuse({ body: '<html><head><meta http-equiv="refresh" content="0;/.well-known/sgcaptcha/"></head></html>' });
  await refuse({ body: '<html><head><title>Just a moment...</title><script>window._cf_chl_opt={}</script></head><body>Checking</body></html>' });
  const real = await audit('https://w.test/', { fetcher: site({ 'https://w.test/': { body: '<html><head><meta name="robots" content="noindex"></head><body>' + 'word '.repeat(120) + '</body></html>' } }) });
  assert.equal(status(real, 'google-allowed'), 'fail', 'a real page hidden from Google is still reported');
});
