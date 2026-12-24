// Turns what was read from many video frames into one message. Pure text work, no browser needed.

const letters = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');

// OCR text tidied up: edges trimmed, blank lines dropped.
export const tidy = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean).join('\n');

// 1 = same, 0 = nothing alike. Counts the single-letter edits between the two.
export function similarity(a, b) {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return 1 - row[b.length] / Math.max(a.length, b.length);
}

// readings: [{ text, confidence }] in the order they appeared, confidence 0 to 100.
// The same text held on screen is kept once (the clearest reading of it). Text that is still being
// typed out is replaced by its longer version. Anything else is a new part of the message.
export function mergeReadings(readings, minConfidence = 50) {
  const kept = [];
  for (const { text: raw, confidence } of readings) {
    const text = tidy(raw), now = letters(text);
    if (now.length < 2 || confidence < minConfidence) continue;
    const last = kept.at(-1);
    if (last) {
      const before = letters(last.text);
      if (similarity(before, now) >= 0.8) {
        // While typing, longer is newer. At equal length, trust the clearer frame.
        if (now.length > before.length || (now.length === before.length && confidence > last.confidence)) kept[kept.length - 1] = { text, confidence };
        continue;
      }
      if (now.length > before.length && similarity(before, now.slice(0, before.length)) >= 0.8) { kept[kept.length - 1] = { text, confidence }; continue; }
      if (now.length < before.length && similarity(now, before.slice(0, now.length)) >= 0.8) continue; // fading out
    }
    kept.push({ text, confidence });
  }
  return kept.map((r) => r.text).join('\n');
}
