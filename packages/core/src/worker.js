// One background worker. It gets the whole job once, then small chunks of it to try.
import { prepare, runChunk } from './chunk.js';

let job = null;

self.onmessage = ({ data }) => {
  if (data.type === 'job') { job = prepare(data.job); return; }
  const began = performance.now();
  const best = runChunk(job, data.start, data.count, data.floor);
  self.postMessage({ best, ms: performance.now() - began });
};
