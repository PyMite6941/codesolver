// Finds your backend. If packages/core/src/index.js exists and exports createSolver,
// the app uses it. Otherwise it uses the mock, so the page still works while you build.

export async function loadBackend() {
  try {
    const real = await import('../../core/src/index.js');
    if (typeof real.createSolver === 'function') {
      return { kind: 'real', createSolver: real.createSolver, getCapabilities: real.getCapabilities ?? defaultCaps, workerCount: real.workerCount, countTries: real.countTries };
    }
    console.warn('core/src/index.js has no createSolver export yet; using the mock.');
  } catch (err) {
    console.info('Backend not found yet, using the mock solver.', err.message);
  }
  const mock = await import('./mock-solver.js');
  return { kind: 'mock', createSolver: mock.createSolver, getCapabilities: mock.getCapabilities };
}

function defaultCaps() {
  return { cores: navigator.hardwareConcurrency || 1, wasm: false };
}
