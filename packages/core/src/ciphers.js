// The six keyword decoders (keyless.js has the ones that need no keyword). Each one is pure math on letter numbers (A=0 ... Z=25):
//   decode(cipher: Uint8Array, key: number[], out: Uint8Array)  fills `out` with the plaintext.
// No strings in here, so it is quick, and any one of these could later move to C as it is.

export const CIPHERS = {
  // plain = cipher - key
  vigenere: {
    keepsLayout: true,
    decode(c, k, out) {
      for (let i = 0, j = 0; i < c.length; i++) {
        out[i] = (c[i] - k[j] + 26) % 26;
        if (++j === k.length) j = 0;
      }
    },
  },

  // plain = key - cipher
  beaufort: {
    keepsLayout: true,
    decode(c, k, out) {
      for (let i = 0, j = 0; i < c.length; i++) {
        out[i] = (k[j] - c[i] + 26) % 26;
        if (++j === k.length) j = 0;
      }
    },
  },

  // Vigenère, but once the key runs out, the plaintext so far carries on as the key.
  autokey: {
    keepsLayout: true,
    decode(c, k, out) {
      for (let i = 0; i < c.length; i++) {
        const shift = i < k.length ? k[i] : out[i - k.length];
        out[i] = (c[i] - shift + 26) % 26;
      }
    },
  },

  // Plain A B C ... was written as the key's letters, then the rest of the alphabet.
  'keyed-alphabet': {
    keepsLayout: true,
    decode(c, k, out) {
      const plainOf = new Uint8Array(26);
      keyedOrder(k).forEach((letter, i) => { plainOf[letter] = i; });
      for (let i = 0; i < c.length; i++) out[i] = plainOf[c[i]];
    },
  },

  // Letter pairs in a 5 by 5 square, I and J sharing a cell. Decoding steps left or up.
  playfair: {
    keepsLayout: false,
    decode(c, k, out) {
      const I = 8, J = 9;
      const square = keyedOrder(k.map((x) => (x === J ? I : x))).filter((x) => x !== J);
      const at = new Uint8Array(26);
      square.forEach((letter, i) => { at[letter] = i; });
      at[J] = at[I];
      let i = 0;
      for (; i + 1 < c.length; i += 2) {
        const a = at[c[i]], b = at[c[i + 1]];
        const ar = Math.floor(a / 5), ac = a % 5, br = Math.floor(b / 5), bc = b % 5;
        if (ar === br) {
          out[i] = square[ar * 5 + (ac + 4) % 5];
          out[i + 1] = square[br * 5 + (bc + 4) % 5];
        } else if (ac === bc) {
          out[i] = square[((ar + 4) % 5) * 5 + ac];
          out[i + 1] = square[((br + 4) % 5) * 5 + bc];
        } else {
          out[i] = square[ar * 5 + bc];
          out[i + 1] = square[br * 5 + ac];
        }
      }
      if (i < c.length) out[i] = c[i]; // a leftover letter has no pair, so it stays as it was
    },
  },

  // The message was written in rows under the key, then read out column by column in the
  // alphabetical order of the key's letters (equal letters go left to right).
  // The last row may be short, so the first few columns can be one letter longer.
  columnar: {
    keepsLayout: false,
    decode(c, k, out) {
      const cols = k.length, rows = Math.floor(c.length / cols), extra = c.length % cols;
      const order = k.map((_, i) => i).sort((a, b) => k[a] - k[b] || a - b);
      let from = 0;
      for (const col of order) {
        const height = rows + (col < extra ? 1 : 0);
        for (let r = 0; r < height; r++) out[r * cols + col] = c[from++];
      }
    },
  },
};

export const KEYED_IDS = Object.keys(CIPHERS);

// The key's letters once each, then every unused letter in A to Z order.
function keyedOrder(k) {
  const seen = new Set(k);
  for (let i = 0; i < 26; i++) seen.add(i);
  return [...seen];
}

// ---------- text in, text out ----------

// Pull the letters out of the text, as numbers.
export function toLetters(text) {
  const out = new Uint8Array(text.length);
  let n = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i) & ~32; // folds a-z onto A-Z
    if (code >= 65 && code <= 90 && text.charCodeAt(i) < 128) out[n++] = code - 65;
  }
  return out.slice(0, n);
}

// Turn decoded numbers back into text. Ciphers that change letters in place keep the original
// spaces, punctuation and capitals; ones that move or pair letters return plain capitals.
export function toText(letters, original, keepsLayout) {
  const parts = [];
  if (!keepsLayout) {
    for (const x of letters) parts.push(String.fromCharCode(65 + x));
    return parts.join('');
  }
  let n = 0;
  for (let i = 0; i < original.length; i++) {
    const code = original.charCodeAt(i);
    if (code >= 65 && code <= 90) parts.push(String.fromCharCode(65 + letters[n++]));
    else if (code >= 97 && code <= 122) parts.push(String.fromCharCode(97 + letters[n++]));
    else parts.push(original[i]);
  }
  return parts.join('');
}

export function decrypt(method, text, key) {
  const letters = toLetters(text), out = new Uint8Array(letters.length);
  CIPHERS[method].decode(letters, [...toLetters(key)], out);
  return toText(out, text, CIPHERS[method].keepsLayout);
}
