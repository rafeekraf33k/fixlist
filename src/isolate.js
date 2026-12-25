// Runs each scan in its own thread. A page built to freeze or exhaust the HTML
// parser can then only fail its own scan, never take the shop down.
import { Worker } from 'node:worker_threads';
import { FetchError } from './fetcher.js';

export function auditIsolated(url, options, { file = new URL('./worker.js', import.meta.url), timeout = 60_000 } = {}) {
  return new Promise((resolve, reject) => {
    const w = new Worker(file, { workerData: { url, options }, resourceLimits: { maxOldGenerationSizeMb: 128 } });
    const tooHard = () => new FetchError('That page is too complicated for us to check.');
    const timer = setTimeout(() => end(reject, tooHard()), timeout);
    const end = (fn, v) => { clearTimeout(timer); fn(v); w.terminate(); };
    w.on('message', (m) => m.result ? end(resolve, m.result) : end(reject, m.forVisitor ? new FetchError(m.error) : new Error(m.error)));
    w.on('error', (e) => { console.error('Scan thread failed:', e.message); end(reject, tooHard()); });
    w.on('exit', () => end(reject, tooHard()));
  });
}
