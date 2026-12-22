import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Runner } from '../src/controller.js';

test('reports complete progress when the final throttled update is pending', async () => {
  const previousDocument = globalThis.document;
  globalThis.document = { addEventListener() {} };
  const progress = [];
  const solver = {
    async run({ onProgress }) {
      onProgress(1, 2);
      onProgress(2, 2);
      return [];
    },
    stop() {},
  };

  try {
    const runner = new Runner(() => solver, { mode: 'balanced' }, {
      onProgress: (done, total) => progress.push([done, total]),
    });
    await runner.run('ciphertext', ['A', 'B'], ['vigenere']);
    assert.deepEqual(progress[progress.length - 1], [2, 2]);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

test('stop notifies the view and ignores a late solver completion', async () => {
  const previousDocument = globalThis.document;
  globalThis.document = { addEventListener() {} };
  let resolveRun;
  let stopped = false;
  const events = [];
  const solver = {
    run() {
      return new Promise((resolve) => { resolveRun = resolve; });
    },
    stop() { stopped = true; },
  };

  try {
    const runner = new Runner(() => solver, { mode: 'balanced' }, {
      onStopped: (results) => events.push(['stopped', results]),
      onDone: () => events.push(['done']),
    });
    const run = runner.run('ciphertext', ['A'], ['vigenere']);
    runner.stop();
    assert.equal(stopped, true);
    assert.deepEqual(events, [['stopped', []]]);

    resolveRun([]);
    await run;
    assert.deepEqual(events, [['stopped', []]]);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
