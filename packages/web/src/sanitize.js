// Input cleaning. Every piece of text that enters the app passes through here first:
// what she types, what was saved in the browser, and what the backend sends back.
//
// What this protects against:
// - Code injection: the app never runs text as code or HTML. Text is only ever shown with
//   textContent (see app.js), there is no eval(), and nothing is passed to a shell.
//   These functions add a second layer by stripping characters that can hide or disguise text.
// - Hidden characters: zero-width and right-to-left override characters can make a message look
//   different from what it really is (the "Trojan Source" trick). They are removed.
// - Freezing the laptop: very long input is cut to a safe size before any work starts.
// - Broken or tampered saved data: settings are rebuilt from known values only.

export const LIMITS = Object.freeze({
  ciphertext: 100_000,   // characters
  keyLength: 64,         // letters per key
  keyCount: 20_000,      // keys per run
  customWords: 2_000,    // words in her own pack
  typedKeys: 20_000,     // characters in the key box
  resultText: 10_000,    // characters shown per result
  resultKey: 128,
  topN: 50,
});

// Zero-width characters, bidirectional overrides and isolates, the byte order mark,
// and other invisible formatting characters.
const INVISIBLE = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF0-\uFFFB]/g;
// Control characters except tab (09), new line (0A) and carriage return (0D).
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;

// The base cleaner for any free text. Returns the cleaned text plus what changed,
// so the page can tell her when something was removed or cut.
export function cleanText(input, maxLength) {
  let text = typeof input === 'string' ? input : String(input ?? '');
  const before = text.length;
  text = text.normalize('NFC').replace(CONTROL, '').replace(INVISIBLE, '').replace(/\r\n?/g, '\n');
  const removed = before - text.length;
  let truncated = false;
  if (text.length > maxLength) {
    text = text.slice(0, maxLength);
    truncated = true;
  }
  return { text, removed: Math.max(0, removed), truncated };
}

export function cleanCiphertext(input) {
  return cleanText(input, LIMITS.ciphertext);
}

// Accented letters folded to plain A to Z first, so "Voldsøy" becomes VOLDSOY.
const SPECIAL = { 'Ø': 'O', 'Æ': 'AE', 'Œ': 'OE', 'ß': 'SS', 'Ł': 'L', 'Đ': 'D' };

// A key keeps only the letters A to Z. Nothing else can survive, so a key can never
// carry code, a path or a command, whatever was typed.
export function cleanKey(raw) {
  return cleanText(raw, LIMITS.keyLength * 4).text
    .toUpperCase()
    .replace(/[ØÆŒßŁĐ]/g, (ch) => SPECIAL[ch])
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z]/g, '')
    .slice(0, LIMITS.keyLength);
}

// A list of keys from free text: cleaned, uppercase, duplicates removed, capped in count.
export function cleanKeyList(text, max = LIMITS.keyCount) {
  const { text: clean } = cleanText(text, LIMITS.typedKeys);
  const seen = new Set();
  for (const part of clean.split(/[\s,;]+/)) {
    if (seen.size >= max) break;
    const key = cleanKey(part);
    if (key) seen.add(key);
  }
  return [...seen];
}

// Settings from localStorage are untrusted: someone could edit them in the browser's tools,
// or an old version could have saved a different shape. Rebuild from known values only.
export function cleanSettings(saved, defaults, known) {
  const s = (saved && typeof saved === 'object' && !Array.isArray(saved)) ? saved : {};
  const out = { ...defaults };
  const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
  const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback);

  out.theme = oneOf(s.theme, known.themes, defaults.theme);
  out.mode = oneOf(s.mode, known.modes, defaults.mode);
  out.input = oneOf(s.input, known.inputs, defaults.input);
  out.processing = oneOf(s.processing, known.processing, defaults.processing);
  const scale = Number(s.textScale);
  out.textScale = Number.isFinite(scale) ? Math.min(2, Math.max(1, scale)) : defaults.textScale;
  for (const key of ['readableFont', 'wideLines', 'monoResults', 'reduceMotion', 'announce', 'pauseHidden', 'retroEffects']) {
    out[key] = bool(s[key], defaults[key]);
  }
  const ids = (value, allowed, fallback) =>
    Array.isArray(value) ? [...new Set(value.filter((v) => allowed.includes(v)))] : fallback;
  out.packs = ids(s.packs, known.packs, defaults.packs);
  out.methods = ids(s.methods, known.methods, defaults.methods);
  out.customWords = Array.isArray(s.customWords)
    ? cleanKeyList(s.customWords.filter((w) => typeof w === 'string').join(' '), LIMITS.customWords)
    : defaults.customWords;
  return out;
}

// The backend is your code, but results still get checked before they are drawn:
// a bug there should show as a clear error, not break the page.
export function cleanResult(r, knownMethods) {
  if (!r || typeof r !== 'object') return null;
  const key = cleanText(String(r.key ?? ''), LIMITS.resultKey).text;
  const plaintext = cleanText(String(r.plaintext ?? ''), LIMITS.resultText).text;
  const score = Number(r.score);
  const method = knownMethods.includes(r.method) ? r.method : 'unknown';
  if (!key || !Number.isFinite(score)) return null;
  return { method, key, plaintext, score };
}

export function cleanResults(list, knownMethods, topN = LIMITS.topN) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const r of list.slice(0, topN)) {
    const clean = cleanResult(r, knownMethods);
    if (clean) out.push(clean);
  }
  return out;
}
