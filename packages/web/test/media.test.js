import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeReadings, similarity, tidy } from '../src/media/readings.js';
import { checkFile, frameTimes, MEDIA_LIMITS } from '../src/media/read-media.js';

const r = (text, confidence = 90) => ({ text, confidence });

test('text held on screen is kept once, using the clearest reading', () => {
  assert.equal(mergeReadings([r('LXFOPVEFRNHR', 80), r('LXFQPVEFRNHR', 60), r('LXFOPVEFRNHR\n', 95)]), 'LXFOPVEFRNHR');
});
test('typed-out text ends as the whole message, and fading out loses nothing', () => {
  assert.equal(mergeReadings([r('LXF'), r('LXFOPV'), r('LXFOPVEFRNHR'), r('LXFO')]), 'LXFOPVEFRNHR');
});
test('separate screens are joined in order; noise is dropped', () => {
  assert.equal(mergeReadings([r('OPEG OC'), r('~', 90), r('XQ ZZ', 12), r('DPHVPB VSE')]), 'OPEG OC\nDPHVPB VSE');
  assert.equal(mergeReadings([]), '');
});
test('helpers', () => {
  assert.equal(similarity('ABCD', 'ABXD'), 0.75);
  assert.equal(similarity('', 'A'), 0);
  assert.equal(tidy('  a \n\n b\n'), 'a\nb');
});
test('frame times stay inside the video and under the cap', () => {
  assert.deepEqual(frameTimes(1), [0.25, 0.75]);
  assert.equal(frameTimes(0.1).length, 1);
  const long = frameTimes(3600);
  assert.equal(long.length, MEDIA_LIMITS.frames);
  assert.ok(long[0] > 0 && long.at(-1) < 3600);
});
test('wrong or huge files are refused', () => {
  assert.throws(() => checkFile('photo', { type: 'text/html', size: 5 }), /not an image/);
  assert.throws(() => checkFile('video', { type: 'video/mp4', size: 1e12 }), /over 300 MB/);
  checkFile('photo', { type: 'image/png', size: 5 });
});
