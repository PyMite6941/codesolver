// The part of the frontend that does not care how the page looks.
// Whatever design you pick, the view calls these functions and draws what they report.

import { PACKS } from './packs/index.js';

// Key cleaning lives in sanitize.js; re-exported here so older imports keep working.
import { cleanKey, cleanKeyList, LIMITS } from './sanitize.js';
export { cleanKey };
export const parseKeys = (text) => cleanKeyList(text);

// Typed keys always come first, so her own guesses are tried before any pack.
// packIds: ids of the ticked packs. customWords: her own saved pack (array of strings).
export function buildKeyList(typedText, packIds = [], customWords = []) {
  const keys = parseKeys(typedText);
  const have = new Set(keys);
  const add = (word) => {
    if (keys.length >= LIMITS.keyCount) return; // hard cap, so a huge list can't freeze the laptop
    const k = cleanKey(word);
    if (k && !have.has(k)) { have.add(k); keys.push(k); }
  };
  for (const id of packIds) {
    if (id === 'custom') customWords.forEach(add);
    else PACKS.find((p) => p.id === id)?.words.forEach(add);
  }
  return keys;
}

// Calls fn at most once every `ms`, and always delivers the last call.
export function throttle(fn, ms) {
  let last = 0, timer = null, pending = null;
  const fire = () => { last = Date.now(); timer = null; fn(...pending); };
  return (...args) => {
    pending = args;
    const wait = ms - (Date.now() - last);
    if (wait <= 0) fire();
    else if (!timer) timer = setTimeout(fire, wait);
  };
}

// Runs one job on the backend's solver and reports to the view through callbacks.
// view = { onStart, onProgress(done, total), onTrying(method, key), onWorkers(list),
//          onPartial(list), onDone(list), onStopped(list), onError(err), onPause(paused) }
export class Runner {
  // countTries is optional: without it, every key is tried with every method.
  constructor(createSolver, settings, view, countTries = (keys, methods) => keys.length * methods.length) {
    this.countTries = countTries;
    this.createSolver = createSolver;
    this.settings = settings;
    this.view = view;
    this.solver = null;
    this.paused = false;
    this.best = [];
    document.addEventListener('visibilitychange', () => this.#onVisibility());
  }

  get running() { return this.solver !== null; }

  async run(ciphertext, keys, methods) {
    this.stop();
    const solver = this.createSolver({ mode: this.settings.mode, processing: this.settings.processing });
    this.solver = solver;
    this.paused = false; // a run that ended while hidden must not leave the next one marked paused
    this.best = [];
    const total = this.countTries(keys, methods);
    this.view.onStart?.(total);

    // Late callbacks from a stopped or replaced run are ignored, so they can't overwrite the screen.
    const live = () => this.solver === solver;
    const progress = throttle((done, total) => live() && this.view.onProgress?.(done, total), 100);
    const partial = throttle((list) => { if (live()) { this.best = list; this.view.onPartial?.(list); } }, 250);
    const trying = throttle((method, key) => live() && this.view.onTrying?.(method, key), 60);
    const workers = throttle((list) => live() && this.view.onWorkers?.(list), 200);

    try {
      const results = await solver.run({
        ciphertext, keys, methods, topN: 10,
        onProgress: progress,
        onPartial: partial,
        onTrying: trying,
        onWorkers: workers,
      });
      if (this.solver !== solver) return; // a newer run replaced this one
      this.view.onProgress?.(total, total);
      this.best = results;
      this.view.onDone?.(results);
    } catch (err) {
      if (this.solver !== solver) return;
      if (err?.name === 'AbortError') this.view.onStopped?.(this.best);
      else this.view.onError?.(err);
    } finally {
      if (this.solver === solver) this.solver = null;
    }
  }

  stop() {
    if (!this.solver) return;
    const s = this.solver;
    this.solver = null;
    s.stop();
    this.view.onStopped?.(this.best);
  }

  setMode(mode) {
    this.settings.mode = mode;
    this.solver?.setMode?.(mode);
  }

  setProcessing(processing) {
    this.settings.processing = processing;
    this.solver?.setProcessing?.(processing);
  }

  #onVisibility() {
    const s = this.solver;
    if (!s || !this.settings.pauseHidden || !s.pause) return;
    if (document.hidden && !this.paused) { s.pause(); this.paused = true; this.view.onPause?.(true); }
    else if (!document.hidden && this.paused) { s.resume(); this.paused = false; this.view.onPause?.(false); }
  }
}
