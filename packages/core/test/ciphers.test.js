// Answers here come from published examples, not from our own code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decrypt } from '../src/ciphers.js';
import { averageLog, score } from '../src/score.js';
import { toLetters } from '../src/ciphers.js';

test('vigenere', () => {
  assert.equal(decrypt('vigenere', 'LXFOPVEFRNHR', 'LEMON'), 'ATTACKATDAWN');
  assert.equal(decrypt('vigenere', 'Lxfopv, ef rnhr! 42 é', 'LEMON'), 'Attack, at dawn! 42 é');
});

test('beaufort', () => {
  assert.equal(decrypt('beaufort', 'CKMPVCPVWPIWUJOGIUAPVWRIWUUK', 'FORTIFICATION'), 'DEFENDTHEEASTWALLOFTHECASTLE');
});

test('autokey', () => {
  assert.equal(decrypt('autokey', 'QNXEPVYTWTWP', 'QUEENLY'), 'ATTACKATDAWN');
});

test('keyword alphabet', () => {
  assert.equal(decrypt('keyed-alphabet', 'SIAA ZQ LKBA. VA ZOA RFPBLUAOAR!', 'ZEBRAS'), 'FLEE AT ONCE. WE ARE DISCOVERED!');
});

test('playfair, including J read as I', () => {
  const secret = 'BMODZBXDNABEKUDMUIXMMOUVIF';
  assert.equal(decrypt('playfair', secret, 'PLAYFAIREXAMPLE'), 'HIDETHEGOLDINTHETREXESTUMP');
  assert.equal(decrypt('playfair', secret.replaceAll('I', 'J'), 'PLAYFAJREXAMPLE'), 'HIDETHEGOLDINTHETREXESTUMP');
  assert.equal(decrypt('playfair', 'BMO', 'PLAYFAIREXAMPLE').length, 3);
});

test('columnar with full rows, a short last row and a key longer than the text', () => {
  assert.equal(decrypt('columnar', 'EVLNE ACDTK ESEAQ ROFOJ DEECU WIREE', 'ZEBRAS'), 'WEAREDISCOVEREDFLEEATONCEQKJEU');
  assert.equal(decrypt('columnar', 'EVLNACDTESEAROFODEECWIREE', 'ZEBRAS'), 'WEAREDISCOVEREDFLEEATONCE');
  assert.equal(decrypt('columnar', 'CBA', 'CBAZZZ'), 'ABC');
});

test('English scores above scrambled letters, and scores stay between 0 and 1', () => {
  const s = (t) => score(toLetters(t));
  assert.ok(s('Meet me behind the old radio station at midnight') > 0.9);
  assert.ok(s('XQZJKVWPXQGZKJVBXQ') < 0.1);
  for (const t of ['A', 'AB', 'ABC']) assert.ok(s(t) >= 0 && s(t) <= 1);
  assert.ok(Number.isFinite(averageLog(toLetters('A'))));
});
