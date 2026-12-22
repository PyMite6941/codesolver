// Run with: npm test   (uses Node's built-in test runner, no installs needed)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanText, cleanCiphertext, cleanKey, cleanKeyList, cleanSettings, cleanResults, LIMITS,
} from '../src/sanitize.js';

test('keys keep only A to Z, so code and commands cannot survive', () => {
  assert.equal(cleanKey('lemon'), 'LEMON');
  assert.equal(cleanKey('Voldsøy'), 'VOLDSOY');
  assert.equal(cleanKey('café'), 'CAFE');
  assert.equal(cleanKey('$(rm -rf /)'), 'RMRF');
  assert.equal(cleanKey('<script>alert(1)</script>'), 'SCRIPTALERTSCRIPT');
  assert.equal(cleanKey('; DROP TABLE keys;--'), 'DROPTABLEKEYS');
  assert.equal(cleanKey('a'.repeat(500)).length, LIMITS.keyLength);
});

test('hidden and control characters are removed from free text', () => {
  const sneaky = 'HEL\u200BLO\u202EWORLD\u0000\u0007!';
  const out = cleanText(sneaky, 1000);
  assert.equal(out.text, 'HELLOWORLD!');
  assert.equal(out.removed, 4);
  assert.equal(cleanText('a\r\nb\rc', 100).text, 'a\nb\nc');
  assert.equal(cleanText('tabs\tstay\nlines stay', 100).text, 'tabs\tstay\nlines stay');
});

test('very long ciphertext is cut, and the cut is reported', () => {
  const out = cleanCiphertext('X'.repeat(LIMITS.ciphertext + 5));
  assert.equal(out.text.length, LIMITS.ciphertext);
  assert.equal(out.truncated, true);
});

test('key lists drop duplicates and stop at the cap', () => {
  assert.deepEqual(cleanKeyList('lemon, Dema\ndema  LEMON;clancy'), ['LEMON', 'DEMA', 'CLANCY']);
  const many = Array.from({ length: 50 }, (_, i) => 'K' + 'ABCDEFGHIJ'[i % 10] + 'XYZ'[i % 3] + String.fromCharCode(65 + (i % 26))).join(' ');
  assert.ok(cleanKeyList(many, 5).length <= 5);
});

test('tampered settings are rebuilt from known values only', () => {
  const defaults = { theme: 'system', mode: 'balanced', processing: 'parallel', input: 'text', textScale: 1, readableFont: false, wideLines: false,
    monoResults: true, reduceMotion: false, announce: true, pauseHidden: true, retroEffects: true,
    packs: ['twenty-one-pilots'], methods: ['vigenere'], customWords: [] };
  const known = { themes: ['system', 'dark'], modes: ['saver', 'balanced', 'max'], processing: ['parallel', 'sequential'], inputs: ['text', 'photo', 'video'],
    packs: ['twenty-one-pilots', 'custom'], methods: ['vigenere', 'beaufort'] };
  const evil = { theme: '"><img src=x onerror=alert(1)>', mode: 'turbo', processing: 'quantum', input: 'hologram', textScale: 99, announce: 'yes',
    packs: ['twenty-one-pilots', '../../etc/passwd'], methods: 'vigenere', customWords: ['ok', 42, '<b>hi</b>'],
    __proto__: { polluted: true } };
  const out = cleanSettings(evil, defaults, known);
  assert.equal(out.theme, 'system');
  assert.equal(out.mode, 'balanced');
  assert.equal(out.processing, 'parallel');
  assert.equal(out.input, 'text');
  assert.equal(cleanSettings({ processing: 'sequential' }, defaults, known).processing, 'sequential');
  assert.equal(out.textScale, 2);
  assert.equal(out.announce, true);
  assert.deepEqual(out.packs, ['twenty-one-pilots']);
  assert.deepEqual(out.methods, ['vigenere']);
  assert.deepEqual(out.customWords, ['OK', 'BHIB']);
  assert.equal(out.polluted, undefined);
  assert.deepEqual(cleanSettings(null, defaults, known), defaults);
});

test('backend results are checked before drawing', () => {
  const out = cleanResults([
    { method: 'vigenere', key: 'LEMON', plaintext: 'ATTACK\u200BATDAWN', score: 0.9 },
    { method: 'evil', key: 'X', plaintext: 'hi', score: 0.5 },
    { method: 'vigenere', key: '', plaintext: 'no key', score: 1 },
    { method: 'vigenere', key: 'NAN', plaintext: 'bad score', score: 'abc' },
    null, 'string',
  ], ['vigenere']);
  assert.equal(out.length, 2);
  assert.equal(out[0].plaintext, 'ATTACKATDAWN');
  assert.equal(out[1].method, 'unknown');
  assert.deepEqual(cleanResults('not a list', ['vigenere']), []);
});
