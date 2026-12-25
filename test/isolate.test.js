import test from 'node:test';
import assert from 'node:assert/strict';
import { auditIsolated } from '../src/isolate.js';
import { FetchError } from '../src/fetcher.js';

const js = (code) => new URL('data:text/javascript,' + encodeURIComponent(code));

test('a scan that freezes is stopped, and the shop keeps running', async () => {
  let ticks = 0;
  const t = setInterval(() => ticks++, 20);
  await assert.rejects(auditIsolated('x', {}, { file: js('for(;;);'), timeout: 400 }), FetchError);
  clearInterval(t);
  assert.ok(ticks > 5);
});
test('a scan that uses too much memory only fails itself', async () => {
  await assert.rejects(auditIsolated('x', {}, { file: js('const a=[];for(;;)a.push(new Array(1e5).fill(Math.random()))'), timeout: 20_000 }), FetchError);
});
test('messages for the visitor survive the thread', async () => {
  await assert.rejects(auditIsolated('http://127.0.0.1/', {}), (e) => e instanceof FetchError && /not a public website/.test(e.message));
});
