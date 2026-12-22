// How much does this look like English? Looks at every run of three letters and averages how
// common each one is in real English (THE is very common, QXZ is not).
import { TABLE, DIGITS, MIN, MAX } from './trigrams.js';

const LOG = Float32Array.from(TABLE, (ch) => MIN + (DIGITS.indexOf(ch) / 63) * (MAX - MIN));

// Average log10 probability per triple. English lands near -3.4, random letters near -6.
export function averageLog(letters) {
  const n = letters.length - 2;
  if (n < 1) return MIN; // one or two letters say nothing
  let sum = 0;
  for (let i = 0; i < n; i++) sum += LOG[letters[i] * 676 + letters[i + 1] * 26 + letters[i + 2]];
  return sum / n;
}

// The average squeezed onto 0 to 1 for the signal meter. It only ever stretches,
// never reorders, so sorting by score is the same as sorting by the average.
export const score = (letters) => 1 / (1 + Math.exp(-(averageLog(letters) + 4.6) * 3.5));
