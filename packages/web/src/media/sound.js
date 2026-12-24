// Sound tools that need no browser: finding Morse beeps, playing backwards, and the numbers behind
// a sound picture. samples: Float32Array from -1 to 1, one channel. rate: samples per second.

const HOP = 0.005; // seconds between looks at the loudness

// Beeps to dots and dashes, for example "... --- ... / .-", or null when it doesn't sound like Morse.
export function findMorse(samples, rate) {
  const hop = Math.round(rate * HOP), size = hop * 3, frames = Math.floor((samples.length - size) / hop);
  if (frames < 20) return null;
  const tone = loudestTone(samples, rate);
  if (!tone) return null;

  const level = new Float32Array(frames);
  for (let f = 0; f < frames; f++) level[f] = strength(samples, f * hop, size, tone / rate);
  const sorted = Float32Array.from(level).sort();
  const quiet = sorted[Math.floor(frames * 0.1)], loud = sorted[Math.floor(frames * 0.95)];
  if (loud < 0.002 || loud < quiet * 4) return null; // one steady sound, or none

  // Lengths of beeps and silences, in looks. Clicks shorter than 3 looks belong to their surroundings.
  const limit = quiet + (loud - quiet) * 0.4;
  const runs = [];
  for (const v of level) {
    const on = v > limit, last = runs.at(-1);
    if (last?.on === on) last.n++; else runs.push({ on, n: 1 });
  }
  const clean = [];
  for (const r of runs) {
    const last = clean.at(-1);
    if (last && (r.n < 3 || last.on === r.on)) last.n += r.n; else clean.push({ ...r });
  }
  while (clean.length && !clean[0].on) clean.shift();
  while (clean.length && !clean.at(-1).on) clean.pop();

  const beeps = clean.filter((r) => r.on).map((r) => r.n), gaps = clean.filter((r) => !r.on).map((r) => r.n);
  if (beeps.length < 3) return null;
  const dot = dotLength(beeps, gaps);
  // Real Morse only has beeps of 1 and 3 dots. Speech and music have every length.
  const fits = beeps.filter((n) => Math.abs(n / dot - 1) < 0.5 || Math.abs(n / dot - 3) < 0.9).length;
  if (fits / beeps.length < 0.85) return null;

  const code = clean.map(({ on, n }) => {
    const dots = n / dot;
    if (on) return dots < 2 ? '.' : '-';
    return dots < 2 ? '' : dots < 5 ? ' ' : ' / ';
  }).join('');
  // No letter, number or common mark is longer than six, so long strings of beeps are something else.
  const letters = code.split(/[ /]+/);
  return letters.filter((l) => l.length > 6).length > letters.length * 0.1 ? null : code;
}

function dotLength(beeps, gaps) {
  const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  const short = Math.min(...beeps), long = Math.max(...beeps);
  if (long > short * 2) return middle(beeps.filter((n) => n < (short + long) / 2));
  // Only one kind of beep: the shortest silences, one dot long, say which kind it is.
  const pause = gaps.length ? Math.min(...gaps) : short;
  return middle(beeps) > pause * 2 ? middle(beeps) / 3 : middle(beeps);
}

// The pitch that holds the most energy, from 300 to 2000 Hz, where Morse is sent.
function loudestTone(samples, rate) {
  const size = 1024, total = new Float64Array(size / 2);
  const step = Math.max(size, Math.floor(samples.length / 400));
  for (let at = 0; at + size <= samples.length; at += step) spectrum(samples, at, size).forEach((v, i) => { total[i] += v * v; });
  let best = 0;
  for (let i = Math.ceil((300 * size) / rate); i <= Math.min(size / 2 - 1, (2000 * size) / rate); i++) if (total[i] > (total[best] || 0)) best = i;
  return total[best] > 0 ? (best * rate) / size : 0;
}

// How strong one pitch is in a short stretch (the Goertzel method). turn: cycles per sample.
function strength(samples, from, size, turn) {
  const k = 2 * Math.cos(2 * Math.PI * turn);
  let a = 0, b = 0;
  for (let i = from; i < from + size; i++) { const c = samples[i] + k * a - b; b = a; a = c; }
  return (Math.sqrt(Math.max(0, a * a + b * b - k * a * b)) * 2) / size;
}

// Loudness of every pitch in `size` samples (a power of two), low to high.
export function spectrum(samples, from, size) {
  const re = new Float32Array(size), im = new Float32Array(size), bits = Math.log2(size);
  for (let i = 0; i < size; i++) {
    let j = 0;
    for (let b = 0; b < bits; b++) if (i & (1 << b)) j |= 1 << (bits - 1 - b);
    re[j] = (samples[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size)); // soft edges
  }
  for (let half = 1; half < size; half *= 2) {
    for (let k = 0; k < half; k++) {
      const c = Math.cos((Math.PI * k) / half), s = -Math.sin((Math.PI * k) / half);
      for (let i = k; i < size; i += half * 2) {
        const j = i + half, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c;
        re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
      }
    }
  }
  return Float32Array.from({ length: size / 2 }, (_, i) => Math.hypot(re[i], im[i]) / size);
}

// A sound picture: time from left to right, high pitches at the top. One brightness (0 to 255) per dot.
export function soundPicture(samples, width, height) {
  const size = 2048, out = new Uint8ClampedArray(width * height);
  for (let x = 0; x < width; x++) {
    const s = spectrum(samples, Math.floor((x * Math.max(0, samples.length - size)) / width), size);
    for (let y = 0; y < height; y++) {
      const from = Math.floor(((height - 1 - y) * s.length) / height), to = Math.max(from + 1, Math.floor(((height - y) * s.length) / height));
      let peak = 0;
      for (let i = from; i < to; i++) if (s[i] > peak) peak = s[i];
      out[y * width + x] = ((20 * Math.log10(peak + 1e-6) + 100) / 80) * 255; // -100 dB is black, -20 dB white
    }
  }
  return out;
}

// The sound played from end to start, as the bytes of a WAV file.
export function backwardsWav(samples, rate) {
  const data = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const word = (at, text) => [...text].forEach((c, i) => data.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'); data.setUint32(4, 36 + samples.length * 2, true); word(8, 'WAVEfmt ');
  data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 1, true);
  data.setUint32(24, rate, true); data.setUint32(28, rate * 2, true); data.setUint16(32, 2, true); data.setUint16(34, 16, true);
  word(36, 'data'); data.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) data.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[samples.length - 1 - i])) * 32767, true);
  return data.buffer;
}
