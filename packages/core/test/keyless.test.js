// Answers here come from published examples or standard tables, not from our own code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEYLESS } from '../src/keyless.js';
import { prepare, runChunk, planJobs } from '../src/chunk.js';
import { METHOD_IDS } from '../src/solver.js';
import { METHODS } from '../../web/src/methods.js';

const open = (method, label, raw) => {
  const i = KEYLESS[method].labels.indexOf(label);
  assert.ok(i >= 0, label);
  return KEYLESS[method].solve(i, prepare({ ciphertext: raw, keys: [], methods: [method], topN: 5 }));
};
const scan = (ciphertext, methods = METHOD_IDS, keys = []) => {
  const job = prepare({ ciphertext, keys, methods, topN: 5 });
  return runChunk(job, 0, job.plan.total);
};

test('the page lists exactly the methods the solver has', () => {
  assert.deepEqual(METHODS.map((m) => m.id).sort(), [...METHOD_IDS].sort());
  for (const m of METHODS) assert.equal(Boolean(m.keyless), m.id in KEYLESS, m.id);
  assert.equal(new Set(METHODS.map((m) => m.tag)).size, METHODS.length);
});

test('caesar and atbash', () => {
  assert.equal(open('caesar', 'SHIFT 3', 'VWDQ LV QRW ZKDW KH VHHPV'), 'STAN IS NOT WHAT HE SEEMS');
  assert.equal(open('caesar', 'SHIFT 13', 'Uryyb, Jbeyq!'), 'Hello, World!');
  assert.equal(open('atbash', 'A=Z', 'Svool, Dliow!'), 'Hello, World!');
});

test('number codes, with every common way of spacing them', () => {
  for (const raw of ['8-5-12-12-15 23-15-18-12-4', '8 5 12 12 15 / 23 15 18 12 4', '8 5 12 12 15  23 15 18 12 4', '8.5.12.12.15 23.15.18.12.4', '8–5–12–12–15 23–15–18–12–4', '8, 5, 12, 12, 15 / 23, 15, 18, 12, 4']) {
    assert.match(open('a1z26', 'A=1', raw), /^HELLO +WORLD$/, raw);
  }
  assert.equal(open('a1z26', 'A=1', '27 3 4'), null);
  assert.equal(open('a1z26', 'A=1', '0 3 4'), null);
  // Numbers work with the letter methods as well, keyword ones included: LXFOPVEFRNHR with LEMON.
  const [best] = scan('12-24-6-15-16-22 5-6 18-14-8-18', ['vigenere'], ['LEMON']);
  assert.equal(best.plaintext, 'ATTACK AT DAWN');
});

test('morse, with fancy dots and dashes and either meaning', () => {
  assert.equal(open('morse', 'DOT=.', '.... . .-.. .-.. --- / .-- --- .-. .-.. -..'), 'HELLO WORLD');
  assert.equal(open('morse', 'DOT=.', '•••• • •—•• •—•• ———  •—— ——— •—• •—•• —••'), 'HELLO WORLD');
  assert.equal(open('morse', 'DOT=-', '--- ... ---'), 'SOS');
  assert.equal(open('morse', 'DOT=.', 'hello'), null);
});

test('computer codes', () => {
  assert.equal(open('computer', 'BINARY', '01001000 01101001'), 'Hi');
  assert.equal(open('computer', 'BINARY', '0100100001101001'), 'Hi');
  assert.equal(open('computer', 'BINARY', '1001000 1101001'), 'Hi');
  assert.equal(open('computer', 'HEX', '48 65 6c 6c 6f'), 'Hello');
  assert.equal(open('computer', 'HEX', '0x48 0x65 0x6c 0x6c 0x6f'), 'Hello');
  assert.equal(open('computer', 'DECIMAL', '72 101 108 108 111'), 'Hello');
  assert.equal(open('computer', 'BASE64', 'SGVsbG8sIFdvcmxkIQ=='), 'Hello, World!');
  assert.equal(open('computer', 'BINARY A=1', '01000 01001'), 'HI');
  assert.equal(open('computer', 'BASE64', 'not base64!'), null);
});

test('tap code, polybius, bacon and rail fence', () => {
  assert.equal(open('square', 'NO K (TAP)', '52 11 44 15 42'), 'WATER');
  assert.equal(open('square', 'NO J', '23 15 31 31 34'), 'HELLO');
  assert.equal(open('square', 'NO J, COLUMN FIRST', '32 51 13 13 43'), 'HELLO');
  assert.equal(open('bacon', '24 LETTERS', 'AABBB AABAA ABABA ABABA ABBAB'), 'HELLO');
  assert.equal(open('bacon', '26 LETTERS', '00111 00100 01011 01011 01110'), 'HELLO');
  assert.equal(open('rail-fence', '3 RAILS', 'WECRUO ERDSOEERNTNE AIVDAC'), 'WEAREDISCOVEREDRUNATONCE');
});

test('backwards and hidden letters', () => {
  assert.equal(open('reverse', 'WHOLE TEXT', '!dlroW ,olleH'), 'Hello, World!');
  assert.equal(open('reverse', 'EACH WORD', 'olleH, dlroW!'), 'Hello, World!');
  assert.equal(open('hidden', 'FIRST LETTER OF LINES', 'dark is the road\neven now we walk\nmorning may come\nas it always does'), 'DEMA');
  assert.equal(open('hidden', 'CAPITALS', 'the hiLls arE green And the riVer runs dEep'), 'LEAVE');
  assert.equal(open('hidden', 'CAPITALS', 'ALL CAPITALS'), null);
});

test('jobs without a keyword come first and are counted once, however long the key list', () => {
  const plan = planJobs(['LEMON', 'DEMA'], ['vigenere', 'morse', 'beaufort']);
  assert.equal(plan.total, 2 + 4);
  assert.deepEqual([0, 2, 3, 4].map((i) => plan.at(i).method), ['morse', 'vigenere', 'beaufort', 'vigenere']);
  assert.equal(planJobs([], ['vigenere']).total, 0);
  assert.equal(planJobs([], ['caesar']).total, 25);
});

test('short everyday codes come out on top, and each message is listed once', () => {
  const quick = METHOD_IDS.filter((m) => m in KEYLESS && m !== 'cryptogram');
  for (const raw of ['8-5-12-12-15 23-15-18-12-4', 'KHOOR ZRUOG', 'SVOOL DLIOW']) assert.equal(scan(raw, quick)[0].plaintext, 'HELLO WORLD', raw);
  // Backwards text reads as well word by word, so both ways round are offered.
  assert.ok(scan('DLROW OLLEH', quick).slice(0, 2).some((r) => r.plaintext === 'HELLO WORLD'));
  const list = scan('VWDQ LV QRW ZKDW KH VHHPV');
  assert.equal(new Set(list.map((r) => r.plaintext)).size, list.length);
});

test('odd input never throws, and a wrong kind of code is left alone', () => {
  for (const raw of ['.', '-', '. .', '1', '0', 'A', 'zz', '99999999999999999999', '1-2', '=====', '\n\n', '01', 'é', '1 a 2', '/'.repeat(50) + '..']) scan(raw);
  // A keyword cipher without its keyword must not look solved.
  const [best] = scan('Vvq psomuhlqe iwew qqgqv icsej ivwql afvr ysu wqdr bvi sinplnx dh yfgvi hsd qvs xilaufh.');
  assert.ok(best.score < 0.8, `${best.method} ${best.score}`);
});
