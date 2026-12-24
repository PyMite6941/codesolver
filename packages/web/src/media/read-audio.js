// Sound file in; Morse, a backwards copy and a sound picture out. Nothing is uploaded.
import { findMorse, backwardsWav, soundPicture } from './sound.js';

export const AUDIO_LIMITS = Object.freeze({ bytes: 50 * 1024 * 1024, seconds: 600, rate: 44_100, width: 1000, height: 300 });

export function checkAudio(file) {
  // A video is welcome too: its sound is used.
  if (!/^(audio|video)\//.test(file.type)) throw new Error('That file has no sound. Choose an audio or video file.');
  if (file.size > AUDIO_LIMITS.bytes) throw new Error(`That file is over ${AUDIO_LIMITS.bytes / 1024 / 1024} MB. Try a smaller one.`);
}

// → { morse: string or null, backwards: Blob, picture: canvas }
export async function readAudio(file, { signal, onStatus = () => {} }) {
  checkAudio(file);
  onStatus('Opening the sound...');
  await shortEnough(file);
  let sound;
  try { sound = await new OfflineAudioContext(1, 1, AUDIO_LIMITS.rate).decodeAudioData(await file.arrayBuffer()); }
  catch { throw new Error('This browser cannot open that sound. Try an MP3 or WAV.'); }
  signal?.throwIfAborted();
  const samples = mono(sound);

  onStatus('Listening for Morse code...');
  await breathe();
  const morse = findMorse(samples, sound.sampleRate);
  signal?.throwIfAborted();

  onStatus('Drawing the sound...');
  await breathe();
  const picture = draw(samples);
  signal?.throwIfAborted();
  return { morse, picture, backwards: new Blob([backwardsWav(samples, sound.sampleRate)], { type: 'audio/wav' }) };
}

const breathe = () => new Promise((r) => setTimeout(r, 30)); // lets the page show the new status

// A small file can hold hours of sound, so its length is checked before it is unpacked into memory.
function shortEnough(file) {
  return new Promise((resolve, reject) => {
    const player = new Audio(), url = URL.createObjectURL(file);
    const done = (settle, value) => { URL.revokeObjectURL(url); settle(value); };
    player.preload = 'metadata';
    player.onloadedmetadata = () => (Number.isFinite(player.duration) && player.duration > AUDIO_LIMITS.seconds
      ? done(reject, new Error(`That sound is over ${AUDIO_LIMITS.seconds / 60} minutes. Trim it to the part with the code.`))
      : done(resolve));
    player.onerror = () => done(reject, new Error('This browser cannot open that sound. Try an MP3 or WAV.'));
    player.src = url;
  });
}

function mono(sound) {
  const out = sound.getChannelData(0).slice();
  for (let c = 1; c < sound.numberOfChannels; c++) sound.getChannelData(c).forEach((v, i) => { out[i] += v; });
  if (sound.numberOfChannels > 1) for (let i = 0; i < out.length; i++) out[i] /= sound.numberOfChannels;
  return out;
}

function draw(samples) {
  const { width, height } = AUDIO_LIMITS, canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d'), image = ctx.createImageData(width, height);
  soundPicture(samples, width, height).forEach((v, i) => image.data.set([v * 0.5, v, v * 0.7, 255], i * 4));
  ctx.putImageData(image, 0, 0);
  return canvas;
}
