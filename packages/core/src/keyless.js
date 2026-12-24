// Puzzles that need no keyword. Each method has a fixed list of tries, named by `labels` (shown
// where a key would be), and solve(i, { raw, text }) returns the message, or null when this kind
// of code clearly isn't what was given.
//   raw:  exactly what the user entered
//   text: the same, or the letters it stands for when it was all numbers from 1 to 26, so
//         number codes can also be shifted, mirrored or keyed (Gravity Falls does this)
import { toLetters, toText } from './ciphers.js';
import { breakAlphabet, RESTARTS } from './cryptogram.js';
import { score } from './score.js';

const A = 65;
const letter = (n) => String.fromCharCode(A + n);
const mapLetters = (text, fn) => toText(toLetters(text).map(fn), text, true);
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const printable = (s) => (s && /^[\t\n\r\x20-\x7E]+$/.test(s) ? s : null);

export const KEYLESS = {
  caesar: {
    labels: range(1, 25).map((n) => `SHIFT ${n}`),
    solve: (i, { text }) => mapLetters(text, (x) => (x + 25 - i) % 26),
  },

  // Mirrored alphabet, alone or with a Caesar shift undone afterwards.
  atbash: {
    labels: ['A=Z', ...range(1, 25).map((n) => `A=Z, SHIFT ${n}`)],
    solve: (i, { text }) => mapLetters(text, (x) => (51 - x - i) % 26),
  },

  a1z26: { labels: ['A=1'], solve: (_, { raw }) => fromNumbers(raw) },

  reverse: {
    labels: ['WHOLE TEXT', 'EACH WORD'],
    solve: (i, { text }) => (i === 0 ? flip(text) : text.replace(/[A-Za-z]+/g, flip)),
  },

  morse: {
    labels: ['DOT=.', 'DOT=-'],
    solve: (i, { raw }) => fromMorse(raw, i === 1),
  },

  computer: {
    labels: ['BINARY', 'HEX', 'DECIMAL', 'BASE64', 'BINARY A=1', 'BINARY A=0'],
    solve: (i, { raw }) => [bytes(2), bytes(16), bytes(10), fromBase64, fiveBit(1), fiveBit(0)][i](raw),
  },

  // Pairs of numbers from 1 to 5 pointing into a square. Tap code has no K, a Polybius square no J.
  square: {
    labels: ['NO J', 'NO K (TAP)', 'NO J, COLUMN FIRST', 'NO K, COLUMN FIRST'],
    solve: (i, { raw }) => fromSquare(raw, i % 2 ? 'ABCDEFGHIJLMNOPQRSTUVWXYZ' : 'ABCDEFGHIKLMNOPQRSTUVWXYZ', i > 1),
  },

  // Five A/B (or 0/1) marks per letter. The old alphabet joins I/J and U/V.
  bacon: {
    labels: ['24 LETTERS', '26 LETTERS', '24 LETTERS, SWAPPED', '26 LETTERS, SWAPPED'],
    solve: (i, { raw }) => fromBacon(raw, i % 2 ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'ABCDEFGHIKLMNOPQRSTUWXYZ', i > 1),
  },

  'rail-fence': {
    labels: range(2, 10).map((n) => `${n} RAILS`),
    solve: (i, { text }) => fromRails(toLetters(text), i + 2),
    // With only a letter or two on each rail this is just shuffling, and may spell something by luck.
    trust: (length, i) => Math.min(1, length / ((i + 2) * 4)),
  },

  // A message tucked inside ordinary writing.
  hidden: {
    labels: ['FIRST LETTER OF WORDS', 'FIRST LETTER OF LINES', 'LAST LETTER OF WORDS', 'LAST LETTER OF LINES', 'CAPITALS', 'SMALL LETTERS'],
    solve: (i, { raw }) => fromHidden(raw, i),
    // Picking a few letters often makes a word by luck, so short finds count for less.
    trust: (length) => Math.min(1, length / 20),
  },

  // Every letter (or symbol typed as a letter) stands for another one. Works by trial and
  // improvement, so it can fool itself on short messages and is trusted by length.
  cryptogram: {
    labels: range(1, RESTARTS).map((n) => `ATTEMPT ${n}`),
    solve: (i, { text }) => {
      const letters = toLetters(text);
      if (letters.length <= 20 || score(letters) > 0.8) return null; // too short, or already English
      const plain = breakAlphabet(letters, i);
      return toText(letters.map((x) => plain[x]), text, true);
    },
    trust: (length) => Math.min(0.95, (length - 20) / 100),
  },
};

export const KEYLESS_IDS = Object.keys(KEYLESS);

const flip = (s) => [...s].reverse().join('');

// "8-5-12-12-15 20-8-5-18-5" or "8 5 12 12 15 / 20 8 5 18 5" to HELLO THERE.
// null unless there are at least two numbers and every one is from 1 to 26.
export function fromNumbers(raw) {
  const text = raw.replace(/[‐-―−]/g, '-');
  const numbers = text.match(/\d+/g);
  if (!numbers || numbers.length < 2 || numbers.some((n) => Number(n) < 1 || Number(n) > 26)) return null;
  // With dashes or dots inside words, a space ends a word. Otherwise a single space only parts letters.
  const word = /\d[-._]\d/.test(text) ? /\d+(?:[-._]\d+)*/g : /\d+(?:(?:[,;][ \t]?|[ \t])\d+)*/g;
  return text.replace(word, (w) => w.match(/\d+/g).map((n) => letter(n - 1)).join(''))
    .replace(/[ \t]*[/|][ \t]*/g, ' ');
}

const MORSE = Object.fromEntries((
  'A.- B-... C-.-. D-.. E. F..-. G--. H.... I.. J.--- K-.- L.-.. M-- N-. O--- P.--. Q--.- R.-. S... T- U..- V...- W.-- X-..- Y-.-- Z--.. '
  + '0----- 1.---- 2..--- 3...-- 4....- 5..... 6-.... 7--... 8---.. 9----.').split(' ').map((s) => [s.slice(1), s[0]]));
const PUNCTUATION = { '.-.-.-': '.', '--..--': ',', '..--..': '?', '-.-.--': '!', '.----.': "'", '-....-': '-', '-..-.': '/', '---...': ':', '.-..-.': '"' };

function fromMorse(raw, swapped) {
  let text = raw.trim().replace(/[·•∙⋅*]/g, '.').replace(/[‐-―−_]/g, '-').replace(/…/g, '...');
  if (!/^[-.\s/|]+$/.test(text) || !/[-.]/.test(text)) return null;
  if (swapped) text = text.replace(/[-.]/g, (c) => (c === '.' ? '-' : '.'));
  const words = text.split(/\s*[/|]+\s*|\s{2,}|\n/).filter(Boolean);
  return words.map((w) => w.split(/\s+/).filter(Boolean).map((c) => MORSE[c] ?? PUNCTUATION[c] ?? '?').join('')).join(' ');
}

// Character codes, spaced out or (binary and hex) run together.
const bytes = (base) => (raw) => {
  const text = raw.trim().replace(/\b0[xb]/gi, '');
  const digits = { 2: /^[01]+$/, 10: /^\d{2,3}$/, 16: /^[0-9a-f]+$/i }[base];
  const width = { 2: 8, 16: 2 }[base];
  let parts = text.split(/[\s,;:-]+/).filter(Boolean);
  if (!parts.length || !parts.every((p) => digits.test(p))) return null;
  if (width && !(base === 2 && parts.every((p) => p.length === 7))) {
    const joined = parts.join('');
    if (joined.length % width) return null;
    parts = joined.match(new RegExp(`.{${width}}`, 'g'));
  }
  return printable(parts.map((p) => String.fromCharCode(parseInt(p, base))).join(''));
};

function fromBase64(raw) {
  const text = raw.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (text.length < 4 || text.length % 4 === 1 || !/^[A-Za-z0-9+/]+$/.test(text)) return null;
  return printable(atob(text));
}

const fiveBit = (first) => (raw) => {
  const text = raw.replace(/\s+/g, '');
  if (!/^[01]+$/.test(text) || text.length % 5) return null;
  const numbers = text.match(/.{5}/g).map((b) => parseInt(b, 2) - first);
  return numbers.every((n) => n >= 0 && n < 26) ? numbers.map(letter).join('') : null;
};

function fromSquare(raw, square, columnFirst) {
  const words = raw.trim().split(/\s*[/|\n]\s*|\s{2,}/).map((w) => w.replace(/[\s,;.-]+/g, ''));
  if (!words.every((w) => /^([1-5]{2})+$/.test(w))) return null;
  return words.map((w) => w.match(/../g).map(([r, c]) => (columnFirst ? square[(c - 1) * 5 + (r - 1)] : square[(r - 1) * 5 + (c - 1)])).join('')).join(' ');
}

function fromBacon(raw, alphabet, swapped) {
  const marks = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/0/g, 'A').replace(/1/g, 'B');
  if (!/^[AB]+$/.test(marks) || marks.length % 5) return null;
  const one = swapped ? 'A' : 'B';
  const out = marks.match(/.{5}/g).map((five) => alphabet[parseInt([...five].map((m) => (m === one ? 1 : 0)).join(''), 2)]);
  return out.includes(undefined) ? null : out.join('');
}

// Written in a zigzag across the rails, then read off rail by rail.
function fromRails(letters, rails) {
  if (letters.length <= rails) return null;
  const turn = 2 * (rails - 1), out = new Uint8Array(letters.length);
  let from = 0;
  for (let r = 0; r < rails; r++) {
    for (let i = r; i < letters.length; i++) {
      const at = i % turn;
      if (Math.min(at, turn - at) === r) out[i] = letters[from++];
    }
  }
  return toText(out, '', false);
}

function fromHidden(raw, i) {
  if (i > 3) {
    // Only the rarer case can be the hidden one; the other is just the writing around it.
    const capitals = raw.replace(/[^A-Z]/g, ''), small = raw.replace(/[^a-z]/g, '').toUpperCase();
    const [found, rest] = i === 4 ? [capitals, small] : [small, capitals];
    return found.length < rest.length ? found : null;
  }
  const parts = raw.split(i % 2 ? /\n+/ : /\s+/).map((p) => p.replace(/[^A-Za-z]/g, '')).filter(Boolean);
  if (parts.length < 3) return null;
  return parts.map((p) => (i < 2 ? p[0] : p.at(-1))).join('').toUpperCase();
}
