// The work one worker does: try a run of jobs and report the best ones.
// Kept apart from worker.js so tests can call it without starting a real worker.
import { CIPHERS, toLetters, toText } from './ciphers.js';
import { score } from './score.js';

// Jobs are numbered 0 to keys × methods - 1. All methods for the first key come first, then the
// second key, and so on, so her own typed guesses are always tried before the packs.
export function jobAt(index, keys, methods) {
  return { key: keys[Math.floor(index / methods.length)], method: methods[index % methods.length] };
}

// Best first. Equal scores go to the earlier job, so the final list never depends on
// which worker happened to finish first.
export const byBest = (a, b) => b.score - a.score || a.index - b.index;

export function prepare({ ciphertext, keys, methods, topN }) {
  const letters = toLetters(ciphertext);
  return { ciphertext, keys, methods, topN, letters, out: new Uint8Array(letters.length) };
}

// floor: the lowest score still in the top list. Anything below it can't place, so it isn't sent.
export function runChunk(job, start, count, floor = -Infinity) {
  const best = [];
  for (let index = start; index < start + count; index++) {
    const { key, method } = jobAt(index, job.keys, job.methods);
    const cipher = CIPHERS[method];
    cipher.decode(job.letters, [...toLetters(key)], job.out);
    const s = score(job.out);
    if (s < floor || (best.length === job.topN && s <= best[best.length - 1].score)) continue;
    // Building text is the slow part, so only promising tries get that far.
    best.push({ index, method, key, score: s, plaintext: toText(job.out, job.ciphertext, cipher.keepsLayout) });
    best.sort(byBest);
    if (best.length > job.topN) best.pop();
  }
  return best;
}
