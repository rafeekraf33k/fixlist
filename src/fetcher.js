// Fetches customer-supplied URLs. Because strangers choose the address, every
// connection (including each redirect hop) is checked at DNS time so the server
// can never be tricked into reading private or internal machines.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import zlib from 'node:zlib';
import ipaddr from 'ipaddr.js';

export class FetchError extends Error {}

export function isPublicIp(ip) {
  try {
    return ipaddr.process(ip).range() === 'unicast';
  } catch {
    return false;
  }
}

function safeLookup(host, opts, cb) {
  dns.lookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err);
    if (!list.length || list.some((a) => !isPublicIp(a.address)))
      return cb(new FetchError('That is not a public website, so we can’t check it.'));
    if (opts.all) return cb(null, list);
    cb(null, list[0].address, list[0].family);
  });
}

export function normalizeUrl(input) {
  let s = String(input || '').trim();
  if (!s || s.length > 500) throw new FetchError('Type your website address first.');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  let u;
  try {
    u = new URL(s);
  } catch {
    throw new FetchError('That doesn’t look like a website address. It should look something like yourshop.com.');
  }
  assertAllowed(u);
  if (!u.hostname.includes('.')) throw new FetchError('That doesn’t look like a website address. It should look something like yourshop.com.');
  u.hash = '';
  return u.href;
}

function assertAllowed(u) {
  if (!/^https?:$/.test(u.protocol)) throw new FetchError('We can only check addresses that start with http or https.');
  if (u.username || u.password) throw new FetchError('Please remove the login details from the address.');
  if (u.port) throw new FetchError('We can’t check an address with a port number in it.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (ipaddr.isValid(host) && !isPublicIp(host)) throw new FetchError('That is not a public website, so we can’t check it.');
}

function once(url, { method, maxBytes, timeout, userAgent }) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    assertAllowed(u);
    const start = performance.now();
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request(u, {
      method,
      lookup: safeLookup,
      agent: false,
      headers: { 'user-agent': userAgent, accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'accept-encoding': 'gzip, br, deflate' },
    });
    const timer = setTimeout(() => req.destroy(new FetchError('That website took too long to answer. Try again in a minute.')), timeout);
    const done = (fn, v) => { clearTimeout(timer); fn(v); };
    req.on('error', (e) => done(reject, e));
    req.on('response', (res) => {
      const ttfb = Math.round(performance.now() - start);
      const base = { url, status: res.statusCode, headers: res.headers, ttfb };
      if ((res.statusCode >= 300 && res.statusCode < 400) || method === 'HEAD' || maxBytes === 0) {
        done(resolve, { ...base, body: '', wireBytes: 0 });
        return req.destroy();
      }
      const enc = (res.headers['content-encoding'] || '').toLowerCase();
      let wireBytes = 0;
      res.on('data', (c) => { wireBytes += c.length; });
      let stream = res;
      if (enc === 'gzip' || enc === 'deflate') stream = res.pipe(zlib.createUnzip());
      else if (enc === 'br') stream = res.pipe(zlib.createBrotliDecompress());
      const chunks = [];
      let size = 0;
      const fail = (e) => { req.destroy(); done(reject, e); };
      stream.on('data', (c) => {
        size += c.length;
        // Counted after decompression, so a zip bomb stops here too.
        if (size > maxBytes) return fail(new FetchError('That page is too big for us to check.'));
        chunks.push(c);
      });
      stream.on('end', () => done(resolve, { ...base, body: Buffer.concat(chunks).toString('utf8'), wireBytes }));
      stream.on('error', fail);
      res.on('error', fail);
      res.on('aborted', () => fail(new FetchError('That website hung up on us. Try again in a minute.')));
    });
    req.end();
  });
}

export async function safeFetch(url, opts = {}) {
  const o = { method: 'GET', maxBytes: 4_000_000, timeout: 10_000, userAgent: 'FixlistBot/1.0', maxRedirects: 5, ...opts };
  const hops = [];
  for (let i = 0; i <= o.maxRedirects; i++) {
    const res = await once(url, o);
    const loc = res.headers.location;
    if (res.status >= 300 && res.status < 400 && loc) {
      hops.push(url);
      url = new URL(loc, url).href;
      continue;
    }
    return { ...res, hops };
  }
  throw new FetchError('That website keeps sending us round in circles, so we can’t check it.');
}
