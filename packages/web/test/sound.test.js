import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findMorse, backwardsWav, soundPicture, spectrum } from '../src/media/sound.js';
import { checkAudio } from '../src/media/read-audio.js';

const RATE = 8000;
// Beeps made here from the timing rules: dash = 3 dots, gaps of 1, 3 and 7 dots.
function beeps(code, { dot = 0.06, pitch = 700, noise = 0, loud = 0.5 } = {}) {
  const out = [];
  let seed = 1;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1;
  const add = (dots, on) => { for (let i = 0; i < dots * dot * RATE; i++) out.push((on ? loud * Math.sin((2 * Math.PI * pitch * out.length) / RATE) : 0) + noise * random()); };
  add(5, false);
  for (const word of code.split(' / ')) {
    for (const letter of word.split(' ')) { for (const m of letter) { add(m === '.' ? 1 : 3, true); add(1, false); } add(2, false); }
    add(4, false);
  }
  return Float32Array.from(out);
}
const HELLO = '.... . .-.. .-.. --- / .-- --- .-. .-.. -..';

test('morse is found at different speeds, pitches and loudness, and through noise', () => {
  for (const o of [{}, { dot: 0.04 }, { dot: 0.2 }, { pitch: 440 }, { pitch: 1200 }, { loud: 0.05 }, { noise: 0.15 }]) {
    assert.equal(findMorse(beeps(HELLO, o), RATE), HELLO, JSON.stringify(o));
  }
  assert.equal(findMorse(beeps('... --- ...'), RATE), '... --- ...');
  assert.equal(findMorse(beeps('--- --'), RATE), '--- --');
});

test('silence, hiss, a steady note and a wandering tune are not Morse', () => {
  const make = (fn) => Float32Array.from({ length: RATE * 4 }, (_, i) => fn(i / RATE));
  let seed = 7;
  assert.equal(findMorse(make(() => 0), RATE), null);
  assert.equal(findMorse(make(() => ((seed = (seed * 48271) % 2147483647) / 2147483647) - 0.5), RATE), null);
  assert.equal(findMorse(make((t) => 0.5 * Math.sin(2 * Math.PI * 600 * t)), RATE), null);
  assert.equal(findMorse(make((t) => 0.5 * Math.sin(2 * Math.PI * 600 * t) * Math.abs(Math.sin(t * t * 3))), RATE), null);
  assert.equal(findMorse(new Float32Array(10), RATE), null);
});

test('the practice sound says what the answers say', () => {
  const folder = new URL('../../../tests/', import.meta.url);
  const { file, code } = JSON.parse(readFileSync(new URL('answers.json', folder), 'utf8')).find((a) => a.kind === 'audio');
  const bytes = readFileSync(new URL(file, folder));
  const samples = Float32Array.from({ length: (bytes.length - 44) / 2 }, (_, i) => bytes.readInt16LE(44 + i * 2) / 32768);
  assert.equal(findMorse(samples, bytes.readUInt32LE(24)), code);
});

test('backwards sound, spectrum and picture', () => {
  const wav = new DataView(backwardsWav(Float32Array.from([0, 0.5, 1, -2]), 8000));
  assert.deepEqual([44, 46, 48, 50].map((at) => wav.getInt16(at, true)), [-32767, 32767, 16383, 0]);
  const note = Float32Array.from({ length: 4096 }, (_, i) => Math.sin((2 * Math.PI * 1000 * i) / 8000));
  const s = spectrum(note, 0, 1024);
  assert.equal(s.indexOf(Math.max(...s)), 128); // 1000 Hz of 8000, in 1024 steps
  const picture = soundPicture(note, 4, 40); // 1000 Hz is a quarter of the way up
  const column = [...Array(40).keys()].map((y) => picture[y * 4]);
  assert.ok(Math.abs(column.indexOf(Math.max(...column)) - 29) <= 1);
});

test('files without sound are refused', () => {
  assert.throws(() => checkAudio({ type: 'image/png', size: 5 }), /no sound/);
  assert.throws(() => checkAudio({ type: 'audio/mpeg', size: 1e9 }), /over 50 MB/);
  checkAudio({ type: 'video/mp4', size: 5 });
});
