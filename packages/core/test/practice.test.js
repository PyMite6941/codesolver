// Every practice puzzle in tests/ must be solvable: with every method and all the keyword
// packs switched on, the right answer has to come first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepare, runChunk } from '../src/chunk.js';
import { METHOD_IDS } from '../src/solver.js';
import { KEYED_IDS } from '../src/ciphers.js';
import { buildKeyList } from '../../web/src/controller.js';
import { PACKS } from '../../web/src/packs/index.js';

const folder = new URL('../../../tests/', import.meta.url);
const answers = JSON.parse(readFileSync(new URL('answers.json', folder), 'utf8'));
const letters = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');

// Part of the letters that are right; a cryptogram may miss a few rare ones.
const closeness = (got, want) => [...letters(want)].filter((c, i) => c === letters(got)[i]).length / letters(want).length;

for (const a of answers) {
  test(`${a.file} opens`, () => {
    const code = a.kind === 'text' ? readFileSync(new URL(a.file, folder), 'utf8').trim() : a.code;
    const typed = a.file.includes('07') ? 'lantern' : ''; // the one puzzle whose key is not in a pack
    const keys = buildKeyList(typed, PACKS.map((p) => p.id));
    if (KEYED_IDS.includes(a.method)) assert.ok(keys.includes(a.key), 'the key is reachable');
    const job = prepare({ ciphertext: code, keys, methods: METHOD_IDS, topN: 5 });
    const best = runChunk(job, 0, job.plan.total);
    assert.equal(best[0].method, a.method);
    if (a.method === 'cryptogram') return assert.ok(closeness(best[0].plaintext, a.message) > 0.9);
    assert.equal(best[0].key, a.key);
    if (a.method === 'playfair') assert.ok(letters(best[0].plaintext).startsWith(letters(a.message).slice(0, 10)));
    else assert.equal(letters(best[0].plaintext), letters(a.message));
  });
}
