import { parentPort, workerData } from 'node:worker_threads';
import { audit } from './audit.js';
import { FetchError } from './fetcher.js';

try {
  parentPort.postMessage({ result: await audit(workerData.url, workerData.options) });
} catch (e) {
  parentPort.postMessage({ error: e.message, forVisitor: e instanceof FetchError });
}
