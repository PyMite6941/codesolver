// A pretend backend so the frontend can be clicked through before the real one exists.
// It does NOT decode anything. Every result says it is a placeholder, so nobody mistakes
// it for a real answer. It follows CONTRACT.md exactly, so swapping in the real backend
// needs no frontend changes.

import { METHODS } from './methods.js';

export function getCapabilities() {
  return {
    cores: navigator.hardwareConcurrency || 1,
    wasm: false,
    methods: METHODS.map((m) => m.id), // the mock pretends to support everything
  };
}

export function createSolver({ mode, processing }) {
  let stopped = false, paused = false, currentMode = mode, currentProcessing = processing;
  const delay = () => ({ saver: 30, balanced: 12, max: 4 }[currentMode] ?? 12);
  const workerCount = () => {
    if (currentProcessing === 'sequential') return 1;
    const cores = navigator.hardwareConcurrency || 1;
    return { saver: 1, balanced: Math.max(1, Math.floor(cores / 2)), max: Math.max(1, cores - 1) }[currentMode] ?? 1;
  };

  return {
    async run({ keys, methods, topN = 10, onProgress, onPartial, onTrying, onWorkers }) {
      const jobs = methods.flatMap((method) => keys.map((key) => ({ method, key })));
      const results = [];
      for (let i = 0; i < jobs.length; i++) {
        if (stopped) { const e = new Error('stopped'); e.name = 'AbortError'; throw e; }
        while (paused && !stopped) await sleep(100);
        await sleep(delay());
        const { method, key } = jobs[i];
        onTrying?.(method, key);
        // Fake per-worker view: pretend the jobs are dealt out round-robin.
        const n = workerCount();
        onWorkers?.(Array.from({ length: n }, (_, w) => ({
          id: w, method: jobs[Math.min(jobs.length - 1, i + w)].method, key: jobs[Math.min(jobs.length - 1, i + w)].key,
          done: Math.floor((i + 1) / n), rate: Math.round(1000 / delay()),
        })));
        results.push({
          method, key,
          plaintext: `(placeholder: your backend will decode this with ${method} and ${key})`,
          score: ((i * 37) % 100) / 100, // fake, just to exercise sorting and the meters
        });
        results.sort((a, b) => b.score - a.score);
        results.length = Math.min(results.length, topN);
        onProgress?.(i + 1, jobs.length);
        onPartial?.([...results]);
      }
      return results;
    },
    stop() { stopped = true; },
    pause() { paused = true; },
    resume() { paused = false; },
    setMode(m) { currentMode = m; },
    setProcessing(p) { currentProcessing = p; },
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
