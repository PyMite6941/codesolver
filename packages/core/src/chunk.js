// The work one worker does: try a run of jobs and report the best ones.
// Kept apart from worker.js so tests can call it without starting a real worker.
import { CIPHERS, toLetters, toText } from './ciphers.js';
import { KEYLESS, fromNumbers } from './keyless.js';
import { score } from './score.js';

// Numbers every try from 0 to total - 1. Methods that need no keyword come first: they are few.
// Then all keyword methods for the first key, for the second key, and so on, so her own typed
// guesses are always tried before the packs.
export function planJobs(keys, methods) {
  const keyless = methods.filter((m) => m in KEYLESS)
    .flatMap((method) => KEYLESS[method].labels.map((key, variant) => ({ method, key, variant })));
  const keyed = methods.filter((m) => m in CIPHERS);
  return {
    total: keyless.length + keys.length * keyed.length,
    at(index) {
      if (index < keyless.length) return keyless[index];
      const n = index - keyless.length;
      return { key: keys[Math.floor(n / keyed.length)], method: keyed[n % keyed.length] };
    },
  };
}

// Best first. Equal scores go to the earlier job, so the final list never depends on
// which worker happened to finish first.
const byBest = (a, b) => b.score - a.score || a.index - b.index;

// The top list: best first, and each message only once however many ways lead to it.
export function topOf(list, topN) {
  const seen = new Set();
  return list.sort(byBest).filter((r) => !seen.has(r.plaintext) && seen.add(r.plaintext)).slice(0, topN);
}

export function prepare({ ciphertext, keys, methods, topN }) {
  // An all-number code is turned into letters, so every letter method works on it too.
  const text = toLetters(ciphertext).length ? ciphertext : fromNumbers(ciphertext) ?? '';
  const letters = toLetters(text);
  return { raw: ciphertext, text, plan: planJobs(keys, methods), topN, letters, out: new Uint8Array(letters.length) };
}

// floor: the lowest score still in the top list. Anything below it can't place, so it isn't sent.
export function runChunk(job, start, count, floor = -Infinity) {
  let best = [];
  for (let index = start; index < start + count; index++) {
    const { key, method, variant } = job.plan.at(index);
    const attempt = method in KEYLESS ? tryKeyless(job, method, variant) : tryKey(job, method, key);
    if (!attempt) continue;
    const { score: s, plaintext } = attempt;
    if (s < floor || (best.length === job.topN && s <= best[best.length - 1].score)) continue;
    // Building text is the slow part, so only promising tries get that far.
    best = topOf([...best, { index, method, key, score: s, plaintext: plaintext() }], job.topN);
  }
  return best;
}

function tryKey(job, method, key) {
  if (!job.letters.length) return null;
  const cipher = CIPHERS[method];
  cipher.decode(job.letters, [...toLetters(key)], job.out);
  return { score: score(job.out), plaintext: () => toText(job.out, job.text, cipher.keepsLayout) };
}

function tryKeyless(job, method, variant) {
  const { solve, trust } = KEYLESS[method];
  const plaintext = solve(variant, job);
  const letters = plaintext ? toLetters(plaintext) : [];
  if (!letters.length) return null;
  return { score: score(letters) * (trust?.(letters.length, variant) ?? 1), plaintext: () => plaintext };
}
