// The backend's front door. The web app imports only this file; see packages/web/CONTRACT.md.
import { planJobs } from './chunk.js';
import { planWorkers } from './plan.js';
import { METHOD_IDS, Solver } from './solver.js';

const cores = () => globalThis.navigator?.hardwareConcurrency || 1;

export function getCapabilities() {
  return { cores: cores(), wasm: false, methods: [...METHOD_IDS] };
}

// How many workers these settings give on this device, so the page can say so.
export const workerCount = ({ mode, processing }) => planWorkers({ mode, processing, cores: cores() });

// Finished workers wait here for the next scan. A new one has to load its files again, which on a
// slow connection takes longer than the scan itself.
const idle = [];

// How many tries a scan will make. Methods that need no keyword don't depend on the key list.
export const countTries = (keys, methods) => planJobs(keys, methods).total;

export function createSolver({ mode = 'balanced', processing = 'parallel' } = {}) {
  return new Solver({
    mode, processing, cores: cores(),
    makeWorker: () => idle.pop() ?? new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }),
    releaseWorker: (thread) => idle.push(thread),
  });
}
