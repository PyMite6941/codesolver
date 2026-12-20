// The part of the frontend that does not care how the page looks.
// Whatever design you pick, the view calls these functions and draws what they report.

import { PACKS } from './packs/index.js';

// Letters a Vigenère key can use. Accented letters are folded to plain A to Z first,
// so "Voldsøy" becomes VOLDSOY instead of losing a letter.
const SPECIAL = { 'Ø': 'O', 'Æ': 'AE', 'Œ': 'OE', 'ß': 'SS', 'Ł': 'L', 'Đ': 'D' };

export function cleanKey(raw) {
  return raw
    .toUpperCase()
    .replace(/[ØÆŒßŁĐ]/g, (ch) => SPECIAL[ch])
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // é -> e
    .replace(/[^A-Z]/g, '');
}

// "lemon, Dema\nclancy  dema" -> ['LEMON', 'DEMA', 'CLANCY']
export function parseKeys(text) {
  const seen = new Set();
  for (const part of text.split(/[\s,;]+/)) {
    const key = cleanKey(part);
    if (key) seen.add(key);
  }
  return [...seen];
}

// Typed keys always come first, so her own guesses are tried before any pack.
// packIds: ids of the ticked packs. customWords: her own saved pack (array of strings).
export function buildKeyList(typedText, packIds = [], customWords = []) {
  const keys = parseKeys(typedText);
  const have = new Set(keys);
  const add = (word) => { const k = cleanKey(word); if (k && !have.has(k)) { have.add(k); keys.push(k); } };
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
  constructor(createSolver, settings, view) {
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
    const solver = this.createSolver({ mode: this.settings.mode });
    this.solver = solver;
    this.best = [];
    this.view.onStart?.(keys.length * methods.length);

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

  #onVisibility() {
    const s = this.solver;
    if (!s || !this.settings.pauseHidden || !s.pause) return;
    if (document.hidden && !this.paused) { s.pause(); this.paused = true; this.view.onPause?.(true); }
    else if (!document.hidden && this.paused) { s.resume(); this.paused = false; this.view.onPause?.(false); }
  }
}
