import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Solver } from '../src/solver.js';
import { planWorkers } from '../src/plan.js';
import { prepare, runChunk } from '../src/chunk.js';

// Stands in for a browser worker: same messages, same real decoding, on this thread.
class FakeWorker {
  static live = 0; static peak = 0;
  constructor() { FakeWorker.peak = Math.max(FakeWorker.peak, ++FakeWorker.live); }
  postMessage(data) {
    if (data.type === 'job') { this.job = prepare(data.job); return; }
    // A random delay makes workers finish out of order, as real ones do.
    setTimeout(() => {
      if (this.dead) return;
      this.onmessage({ data: { best: runChunk(this.job, data.start, data.count, data.floor), ms: 1 } });
    }, Math.random() * 3);
  }
  terminate() { if (!this.dead) { this.dead = true; FakeWorker.live--; } }
}
const make = (options) => {
  FakeWorker.live = FakeWorker.peak = 0;
  return new Solver({ mode: 'balanced', processing: 'parallel', cores: 8, makeWorker: () => new FakeWorker(), ...options });
};
const letters = (n) => String.fromCharCode(65 + (n % 26), 65 + (Math.floor(n / 26) % 26), 65 + (n % 7));
const KEYS = [...Array.from({ length: 600 }, (_, i) => letters(i)), 'LEMON'];
const JOB = { ciphertext: 'LXFOPVEFRNHR', keys: KEYS, methods: ['vigenere', 'beaufort', 'columnar'] };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('worker plan follows the settings', () => {
  const plan = (processing, mode, cores = 8) => planWorkers({ processing, mode, cores });
  assert.deepEqual(['saver', 'balanced', 'max'].map((m) => plan('parallel', m)), [1, 4, 7]);
  assert.deepEqual(['saver', 'balanced', 'max'].map((m) => plan('sequential', m)), [1, 1, 1]);
  assert.equal(plan('parallel', 'max', 1), 1);
});

test('parallel and sequential give the same answer, using the planned number of workers', async () => {
  const parallel = await make().run(JOB);
  assert.equal(FakeWorker.peak, 4);
  assert.equal(FakeWorker.live, 0);
  const sequential = await make({ processing: 'sequential' }).run(JOB);
  assert.equal(FakeWorker.peak, 1);
  assert.deepEqual(parallel, sequential);
  assert.equal(parallel.length, 10);
  assert.deepEqual([parallel[0].key, parallel[0].plaintext], ['LEMON', 'ATTACKATDAWN']);
});

test('every try is counted once and callbacks match the contract', async () => {
  const progress = []; let workers = [], partial = [];
  await make().run({ ...JOB, onProgress: (d, t) => progress.push([d, t]), onWorkers: (l) => { workers = l; }, onPartial: (l) => { partial = l; } });
  const total = KEYS.length * 3;
  assert.deepEqual(progress.at(-1), [total, total]);
  assert.ok(progress.every(([d], i) => i === 0 || d > progress[i - 1][0]));
  assert.deepEqual(Object.keys(workers[0]).sort(), ['done', 'id', 'key', 'method', 'rate']);
  assert.equal(workers.reduce((n, w) => n + w.done, 0), total);
  assert.deepEqual(Object.keys(partial[0]).sort(), ['key', 'method', 'plaintext', 'score']);
});

test('stop rejects with AbortError and ends every worker', async () => {
  const solver = make();
  const run = solver.run(JOB);
  solver.stop();
  await assert.rejects(run, { name: 'AbortError' });
  assert.equal(FakeWorker.live, 0);
});

test('finished workers are reused by the next run, stopped ones are not', async () => {
  const idle = []; let made = 0;
  const pooled = () => make({
    makeWorker: () => idle.pop() ?? (made++, new FakeWorker()),
    releaseWorker: (thread) => idle.push(thread),
  });
  const first = await pooled().run(JOB);
  assert.deepEqual([made, idle.length], [4, 4]);
  // A different message, so an old job left in a worker would show.
  const other = await pooled().run({ ...JOB, ciphertext: 'KUVNGYCGYMAJOWVUZ' });
  assert.deepEqual(other, await make().run({ ...JOB, ciphertext: 'KUVNGYCGYMAJOWVUZ' }));
  assert.deepEqual(await pooled().run(JOB), first);
  assert.equal(made, 4);
  const solver = pooled(), run = solver.run(JOB);
  solver.stop();
  await assert.rejects(run, { name: 'AbortError' });
  assert.equal(idle.length, 0);
});

test('pause holds the run and resume finishes it', async () => {
  const solver = make(); let done = 0;
  const run = solver.run({ ...JOB, onProgress: (d) => { done = d; } });
  solver.pause();
  await wait(30);
  const held = done;
  await wait(30);
  assert.equal(done, held);
  assert.ok(done < KEYS.length * 3);
  solver.resume();
  assert.equal((await run)[0].key, 'LEMON');
});

test('switching settings mid-run changes the workers without losing tries', async () => {
  const solver = make({ processing: 'sequential' }); let counts = [], last;
  const run = solver.run({ ...JOB, onProgress: (d) => { last = d; }, onWorkers: (l) => counts.push(l.length) });
  solver.setProcessing('parallel');
  solver.setMode('max');
  await wait(8);
  assert.ok(Math.max(...counts) === 7);
  solver.setProcessing('sequential');
  assert.equal((await run)[0].key, 'LEMON');
  assert.equal(last, KEYS.length * 3);
  assert.equal(counts.at(-1), 1);
});

test('bad input and broken workers give a clear error, not a hang', async () => {
  await assert.rejects(make().run({ ...JOB, ciphertext: '?! é' }), /no letters/);
  await assert.rejects(make().run({ ...JOB, keys: ['a b'] }), /A to Z/);
  await assert.rejects(make().run({ ...JOB, methods: ['constructor'] }), /Unknown/);
  assert.deepEqual(await make().run({ ...JOB, keys: [] }), []);
  const broken = make({ makeWorker: () => { const w = { postMessage() { setTimeout(() => w.onerror({}), 1); }, terminate() {} }; return w; } });
  await assert.rejects(broken.run(JOB), /could not start/);
});
