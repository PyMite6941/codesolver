// Every practice puzzle in tests/ must be solvable: with all six methods and all the keyword
// packs switched on, the right answer has to come first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepare, runChunk } from '../src/chunk.js';
import { METHOD_IDS } from '../src/ciphers.js';
import { buildKeyList } from '../../web/src/controller.js';
import { PACKS } from '../../web/src/packs/index.js';

const folder = new URL('../../../tests/', import.meta.url);
const answers = JSON.parse(readFileSync(new URL('answers.json', folder), 'utf8'));
const letters = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');

for (const a of answers) {
  test(`${a.file} opens`, () => {
    const code = a.kind === 'text' ? readFileSync(new URL(a.file, folder), 'utf8').trim() : a.code;
    const typed = a.file.includes('07') ? 'lantern' : ''; // the one puzzle whose key is not in a pack
    const keys = buildKeyList(typed, PACKS.map((p) => p.id));
    assert.ok(keys.includes(a.key), 'the key is reachable');
    const best = runChunk(prepare({ ciphertext: code, keys, methods: METHOD_IDS, topN: 5 }), 0, keys.length * 6);
    assert.deepEqual([best[0].method, best[0].key], [a.method, a.key]);
    if (a.method === 'playfair') assert.ok(letters(best[0].plaintext).startsWith(letters(a.message).slice(0, 10)));
    else assert.equal(letters(best[0].plaintext), letters(a.message));
  });
}
