// The backend's front door. The web app imports only this file; see packages/web/CONTRACT.md.
import { METHOD_IDS } from './ciphers.js';
import { planWorkers } from './plan.js';
import { Solver } from './solver.js';

const cores = () => globalThis.navigator?.hardwareConcurrency || 1;

export function getCapabilities() {
  return { cores: cores(), wasm: false, methods: [...METHOD_IDS] };
}

// How many workers these settings give on this device, so the page can say so.
export const workerCount = ({ mode, processing }) => planWorkers({ mode, processing, cores: cores() });

export function createSolver({ mode = 'balanced', processing = 'parallel' } = {}) {
  return new Solver({
    mode, processing, cores: cores(),
    makeWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }),
  });
}
