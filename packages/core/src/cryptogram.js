// Solves a scrambled alphabet with no keyword: start from a guess, swap two letters at a time and
// keep swaps that read more like English, allowing some bad ones early on so it doesn't get stuck.
import { averageLog } from './score.js';

export const RESTARTS = 12;
const SAMPLE = 600;     // letters looked at; more adds time, not accuracy
const STEPS = 12_000;
const COMMON = [...'ETAOINSHRDLCUMWFGYPBVKJXQZ'].map((c) => c.charCodeAt(0) - 65);

// → plain letter for each coded letter. The same attempt number always gives the same answer,
// so results don't depend on which worker ran it.
export function breakAlphabet(letters, attempt) {
  const sample = letters.subarray(0, SAMPLE), random = seeded(attempt + 1);
  const counts = new Uint32Array(26);
  for (const x of sample) counts[x]++;

  // First guess: the most used coded letter is E, the next is T, and so on.
  const plain = new Uint8Array(26);
  [...counts.keys()].sort((a, b) => counts[b] - counts[a] || a - b).forEach((x, i) => { plain[x] = COMMON[i]; });

  const used = [...counts.keys()].filter((x) => counts[x]);
  const out = sample.map((x) => plain[x]);
  const rate = () => { for (let i = 0; i < sample.length; i++) out[i] = plain[sample[i]]; return averageLog(out); };
  let now = rate(), best = now, bestPlain = plain.slice();
  const swap = (a, b) => { const t = plain[a]; plain[a] = plain[b]; plain[b] = t; };

  for (let step = 0; step < STEPS; step++) {
    const heat = 0.12 * (1 - step / STEPS) ** 2 + 1e-6;
    const a = used[Math.floor(random() * used.length)], b = Math.floor(random() * 26);
    if (a === b) continue;
    swap(a, b);
    const next = rate();
    if (next >= now || random() < Math.exp((next - now) / heat)) {
      now = next;
      if (now > best) { best = now; bestPlain = plain.slice(); }
    } else swap(a, b);
  }
  return bestPlain;
}

// A small repeatable random number source (mulberry32).
function seeded(seed) {
  let a = seed * 0x9E3779B9;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
