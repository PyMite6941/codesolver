// Photo or video file in, coded text out. Nothing is uploaded: it all happens in this tab.
import { OcrPool } from './ocr.js';
import { mergeReadings, tidy } from './readings.js';

export const MEDIA_LIMITS = Object.freeze({
  photoBytes: 25 * 1024 * 1024,
  videoBytes: 300 * 1024 * 1024,
  side: 2000,      // longest side handed to the reader, in pixels
  frames: 90,      // most frames looked at in one video
  every: 0.5,      // seconds between frames, for videos short enough
  readers: 3,      // each one holds a lot of memory, so never as many as there are cores
});

export const abortError = () => Object.assign(new Error('stopped'), { name: 'AbortError' });

export function checkFile(kind, file) {
  if (!file.type.startsWith(kind === 'photo' ? 'image/' : 'video/')) throw new Error(kind === 'photo' ? 'That file is not an image.' : 'That file is not a video.');
  const max = kind === 'photo' ? MEDIA_LIMITS.photoBytes : MEDIA_LIMITS.videoBytes;
  if (file.size > max) throw new Error(`That ${kind === 'photo' ? 'image' : kind} is over ${max / 1024 / 1024} MB. Try a smaller one.`);
}

// workers: how many the Processing and Power settings allow. onStatus(text) reports progress.
export async function readMedia(kind, file, { workers = 1, signal, onStatus = () => {} }) {
  checkFile(kind, file);
  onStatus('Loading the text reader...');
  const pool = await OcrPool.open(kind === 'photo' ? 1 : Math.min(workers, MEDIA_LIMITS.readers));
  const stop = () => pool.close();
  signal?.addEventListener('abort', stop);
  try {
    signal?.throwIfAborted();
    // Closing a reader can leave its last answer hanging, so stopping wins the race.
    return await Promise.race([
      kind === 'photo' ? readPhoto(file, pool, onStatus) : readVideo(file, pool, signal, onStatus),
      new Promise((_, reject) => signal?.addEventListener('abort', () => reject(abortError()))),
    ]);
  } finally {
    signal?.removeEventListener('abort', stop);
    pool.close();
  }
}

async function readPhoto(file, pool, onStatus) {
  let picture;
  try { picture = await createImageBitmap(file); }
  catch { throw new Error('This browser cannot open that image. Try a PNG or JPEG.'); }
  onStatus('Reading the image...');
  const { text } = await pool.read(prepare(picture, picture.width, picture.height));
  picture.close();
  return tidy(text);
}

async function readVideo(file, pool, signal, onStatus) {
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.preload = 'auto';
  const url = URL.createObjectURL(file);
  try {
    video.src = url;
    await event(video, 'loadeddata');
    if (!Number.isFinite(video.duration)) { // recordings made in a browser don't store their length
      video.currentTime = 1e7;
      await event(video, 'seeked');
    }
    const length = Number.isFinite(video.duration) ? video.duration : video.currentTime;
    const times = frameTimes(length);
    const reads = [];
    let before = null, finished = 0;
    const report = () => onStatus(`Reading the video: frame ${finished} of ${times.length}`);

    for (let i = 0; i < times.length; i++) {
      signal?.throwIfAborted();
      const arrived = event(video, 'seeked');
      video.currentTime = times[i];
      await arrived;
      const look = thumbnail(video);
      if (before && !changed(before, look)) { finished++; report(); continue; } // nothing new on screen
      before = look;
      const frame = prepare(video, video.videoWidth, video.videoHeight);
      const read = pool.read(frame).then((r) => { finished++; report(); return r; });
      read.catch(() => {}); // still reported by Promise.all below
      reads.push(read);
      if (reads.length % 6 === 0) await reads[reads.length - 4]; // don't pile up full-size frames in memory
    }
    return mergeReadings(await Promise.all(reads));
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

// Evenly spaced moments, each in the middle of its slice, so none lands on the very last frame.
export function frameTimes(seconds) {
  const count = Math.max(1, Math.min(MEDIA_LIMITS.frames, Math.ceil(seconds / MEDIA_LIMITS.every)));
  return Array.from({ length: count }, (_, i) => ((i + 0.5) * seconds) / count);
}

function event(video, name) {
  return new Promise((resolve, reject) => {
    video.addEventListener(name, resolve, { once: true });
    video.addEventListener('error', () => reject(new Error('This browser cannot play that video. Try an MP4 or WebM.')), { once: true });
  });
}

function draw(source, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); // see-through PNGs get a white page
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return { canvas, ctx, pixels: ctx.getImageData(0, 0, width, height) };
}

// A clean page for the reader: sensible size, gray, dark letters on light.
function prepare(source, width, height) {
  const longest = Math.max(width, height);
  const scale = longest > MEDIA_LIMITS.side ? MEDIA_LIMITS.side / longest : longest < 1000 ? Math.min(2, 1000 / longest) : 1;
  const { canvas, ctx, pixels } = draw(source, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  const p = pixels.data;
  let sum = 0;
  for (let i = 0; i < p.length; i += 4) { p[i] = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]; sum += p[i]; }
  const invert = sum / (p.length / 4) < 110; // mostly dark: light letters on a dark background
  for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = invert ? 255 - p[i] : p[i];
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

const thumbnail = (video) => draw(video, 160, 90).pixels.data;
function changed(a, b) {
  let different = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) > 50) different++;
  return different > 6; // one new letter on screen is already more than this
}
