// The boss: splits a run into chunks, hands them to workers and merges what comes back.
// Workers ask for more as they finish, so a slow core never holds up a fast one.
import { planJobs, topOf } from './chunk.js';
import { KEYED_IDS } from './ciphers.js';
import { KEYLESS_IDS } from './keyless.js';
import { planWorkers } from './plan.js';

export const METHOD_IDS = [...KEYLESS_IDS, ...KEYED_IDS];

const CHUNK_MS = 40;       // aim for chunks this long: quick to pause, cheap to coordinate
const MAX_CHUNK = 5_000;
// Same limits as the frontend's sanitize.js, checked again because the backend must not trust it.
const LIMITS = { ciphertext: 100_000, keyLength: 64, keyCount: 20_000, topN: 50 };

export class Solver {
  #mode; #processing; #cores; #makeWorker; #releaseWorker;
  #workers = [];
  #run = null;      // everything about the current run, or null
  #paused = false;

  // releaseWorker gets each healthy, idle worker a run no longer needs. By default it is ended.
  constructor({ mode, processing, cores, makeWorker, releaseWorker = (thread) => thread.terminate() }) {
    this.#mode = mode;
    this.#processing = processing;
    this.#cores = cores;
    this.#makeWorker = makeWorker;
    this.#releaseWorker = releaseWorker;
  }

  async run({ ciphertext, keys, methods, topN = 10, onProgress, onPartial, onTrying, onWorkers }) {
    check({ ciphertext, keys, methods, topN });
    if (this.#run) throw new Error('This solver is already running.');
    const plan = planJobs(keys, methods), total = plan.total;
    if (total === 0) return [];

    return new Promise((resolve, reject) => {
      this.#run = {
        job: { ciphertext, keys, methods, topN },
        plan, total, next: 0, done: 0, best: [],
        onProgress, onPartial, onTrying, onWorkers, resolve, reject,
      };
      this.#paused = false;
      this.#guard(() => this.#resize());
    });
  }

  stop() {
    const err = new Error('stopped');
    err.name = 'AbortError';
    this.#finish((run) => run.reject(err));
  }

  pause() { this.#paused = true; } // chunks already handed out finish within a moment

  resume() {
    this.#paused = false;
    this.#guard(() => this.#resize());
  }

  setMode(mode) { this.#mode = mode; this.#guard(() => this.#resize()); }
  setProcessing(processing) { this.#processing = processing; this.#guard(() => this.#resize()); }

  // Start or retire workers to match the settings, then give every idle one something to do.
  #resize() {
    const run = this.#run;
    if (!run) return;
    const plan = planWorkers({ processing: this.#processing, mode: this.#mode, cores: this.#cores });
    // Never more workers than there are tries left for them.
    const want = Math.min(plan, run.total - run.next + this.#workers.filter((w) => w.chunk).length);
    this.#workers.forEach((w, i) => { w.retiring = i >= want; });
    while (this.#workers.length < want) this.#workers.push(this.#start());
    for (const w of [...this.#workers]) if (!w.chunk) this.#feed(w);
  }

  #start() {
    let id = 0; // lowest free number, so two channels never share one
    while (this.#workers.some((w) => w.id === id)) id++;
    const w = { id, thread: this.#makeWorker(), chunk: null, size: 1, done: 0, rate: 0, last: null, retiring: false };
    w.thread.onmessage = ({ data }) => this.#guard(() => this.#collect(w, data));
    w.thread.onerror = (event) => {
      event.preventDefault?.();
      this.#fail(new Error(event.message || 'A worker could not start.'));
    };
    w.thread.postMessage({ type: 'job', job: this.#run.job });
    return w;
  }

  #feed(w) {
    const run = this.#run;
    if (w.retiring) {
      this.#letGo(w);
      this.#workers = this.#workers.filter((other) => other !== w);
      return;
    }
    if (this.#paused || run.next >= run.total) return;
    // Near the end chunks shrink, so all workers finish at about the same time.
    const share = Math.ceil((run.total - run.next) / (this.#workers.length * 2));
    const count = Math.max(1, Math.min(w.size, share));
    const start = run.next;
    run.next += count;
    w.chunk = { start, count };
    const { method, key } = run.plan.at(start);
    w.last = { method, key };
    const full = run.best.length === run.job.topN;
    w.thread.postMessage({ type: 'chunk', start, count, floor: full ? run.best.at(-1).score : -Infinity });
    run.onTrying?.(w.last.method, w.last.key);
  }

  #collect(w, { best, ms }) {
    const run = this.#run;
    if (!run || !w.chunk) return; // a message that was already on its way when the run ended
    const { count } = w.chunk;
    w.chunk = null;
    w.done += count;
    run.done += count;

    const speed = count / Math.max(ms, 0.05); // tries per millisecond
    w.rate = Math.round(speed * 1000);
    // Grow at most 8 times at once: the first chunk is slow while the browser warms up.
    w.size = Math.max(1, Math.min(MAX_CHUNK, count * 8, Math.round(speed * CHUNK_MS)));

    if (best.length) {
      run.best = topOf([...run.best, ...best], run.job.topN);
      run.onPartial?.(toResults(run.best));
    }
    run.onProgress?.(run.done, run.total);
    run.onWorkers?.(this.#workers.map(({ id, last, done, rate }) => ({ id, ...last, done, rate })));

    if (run.done === run.total) this.#finish(() => run.resolve(toResults(run.best)), true);
    else if (this.#run === run) this.#feed(w); // a callback may have pressed stop
  }

  // Any bug or failed worker ends the run with an error instead of leaving it hanging.
  #guard(fn) {
    try { fn(); } catch (err) { this.#fail(err); }
  }
  #fail(err) { this.#finish((run) => run.reject(err)); }

  // Only a worker that has answered and owes nothing is safe to use again: a late answer would
  // be counted in the next run.
  #letGo(w) {
    w.thread.onmessage = w.thread.onerror = null;
    if (w.done > 0 && !w.chunk) this.#releaseWorker(w.thread);
    else w.thread.terminate();
  }

  #finish(settle, completed = false) {
    const run = this.#run;
    if (!run) return;
    this.#run = null;
    for (const w of this.#workers) completed ? this.#letGo(w) : w.thread.terminate();
    this.#workers = [];
    settle(run);
  }
}

const toResults = (best) => best.map(({ method, key, plaintext, score }) => ({ method, key, plaintext, score }));

function check({ ciphertext, keys, methods, topN }) {
  if (typeof ciphertext !== 'string' || ciphertext.length > LIMITS.ciphertext) throw new Error('The coded text is missing or too long.');
  if (!/[a-z0-9]|[.\-·•–—_−]\s*[.\-·•–—_−]/i.test(ciphertext)) throw new Error('The coded text has no letters, numbers or Morse code to decode.');
  if (!Array.isArray(keys) || keys.length > LIMITS.keyCount) throw new Error('The keyword list is missing or too long.');
  if (!keys.every((k) => typeof k === 'string' && k.length <= LIMITS.keyLength && /^[A-Z]+$/.test(k))) throw new Error('Keywords can only use the letters A to Z.');
  if (!Array.isArray(methods) || !methods.every((m) => METHOD_IDS.includes(m))) throw new Error('Unknown decoding method.');
  if (!Number.isInteger(topN) || topN < 1 || topN > LIMITS.topN) throw new Error('topN is out of range.');
}
