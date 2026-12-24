# Frontend ↔ backend contract

The web app never decodes anything itself. It only talks to **one object your backend makes**.
Build that object however you like (one Web Worker, many workers, C compiled to WebAssembly).
As long as it has the shape below, the frontend works with it.

## Where the frontend looks for it

`packages/web/src/backend.js` tries to import:

```js
import { createSolver, getCapabilities } from '../../core/src/index.js';
```

That file is `packages/core/src/index.js`. If it is missing or fails to load, the app falls back to `mock-solver.js` (fake results, so you
can click around the UI). The banner at the top tells you which one is running.

## What you export

### `getCapabilities() → { cores: number, wasm: boolean, methods: string[] }`

- `cores`: how many CPU threads the device reports (in the browser: `navigator.hardwareConcurrency`).
- `wasm`: `true` once your C engine is loaded. The Settings screen shows both.
- `methods`: the method ids you can really run. The frontend knows these ids (see `src/methods.js`):
  keyword ones such as `vigenere` and `playfair`, and `keyless` ones such as `caesar` and `morse`. Any it knows but you
  don't list show as "not built yet". Start with just `['vigenere']`.

### `createSolver({ mode, processing }) → Solver`

`processing` comes from Settings: `'parallel'` (several workers, `mode` sets how many) or
`'sequential'` (one worker, one try after another, whatever `mode` says).

`mode` is one of:

| mode | What the user expects |
| --- | --- |
| `'saver'` | Gentle on the laptop: one worker, fine to leave running |
| `'balanced'` | The default: about half the cores |
| `'max'` | As fast as possible, but leave one core free so the page stays smooth |

How many workers each mode really uses is **your decision**. The frontend only passes the word.

### Optional: `workerCount({ mode, processing }) → number`

How many workers those settings give on this device. The page shows it under Power.

### Optional: `countTries(keys, methods) → number`

How many tries a run will make. Methods marked `keyless` in `methods.js` have a fixed number of tries however long
the key list is. Without this function the page assumes keys × methods.

### `solver.run(job) → Promise<Result[]>`

```js
const results = await solver.run({
  ciphertext: 'LXFOPVEFRNHR',        // string, as the user typed it
  keys: ['LEMON', 'DEMA', ...],      // A to Z only, uppercase, duplicates removed, her typed keys first
  methods: ['vigenere', 'beaufort'], // the methods she ticked; try every key with every keyword method
  topN: 10,                          // how many results to keep
  onProgress: (done, total) => {},   // total = countTries(keys, methods)
  onPartial: (bestSoFar) => {},      // optional: the current top list now and then
  onTrying: (method, key) => {},     // optional: what is being tried right now (drives the live log)
  onWorkers: (list) => {},           // optional: one entry per worker (drives the channel meters)
});
```

Resolve with the final top list, best first.

### `Result`

```js
{ method: 'vigenere', key: 'LEMON', plaintext: 'ATTACKATDAWN', score: 0.93 }
```

### Worker entry (for `onWorkers`)

```js
{ id: 0, method: 'vigenere', key: 'CLANCY', done: 412, rate: 9800 }  // rate = tries per second
```

The frontend draws one "channel" meter per entry, so she can see your parallel work happening.
Calling it a few times a second is plenty.

`score` is any number where **higher means more likely**. The frontend shows it as a bar, so a
range of 0 to 1 looks best, but it only needs to sort correctly.

### `solver.stop()`

Called when the user presses Stop or starts a new run. Stop workers quickly and make `run()`
resolve with whatever top list you have (or reject with an `Error` whose `name` is `'AbortError'`).

### Optional: `solver.pause()` and `solver.resume()`

If you add these, the frontend calls `pause()` when the tab is hidden and `resume()` when the user
comes back (only when the "Pause when I switch tabs" setting is on). This is one of the easiest
ways to save battery.

### Optional: `solver.setMode(mode)`

If present, the frontend calls it when the user changes the speed setting during a run.

### Optional: `solver.setProcessing(processing)`

The same, for the parallel or sequential setting.

## What the frontend already handles (so you don't have to)

- Splitting the key box into a clean list (commas, spaces, new lines), uppercasing, removing duplicates.
- Adding the keyword packs she ticked (band top 100, other franchises, her own pack) after her typed keys.
- Throttling redraws (progress about 10 per second, the live log about 16), however often you call back.
- Announcing progress and results to screen readers.

## Security rules for the backend

The frontend already cleans what goes in and checks what comes out (`src/sanitize.js`), but your
backend is the other half of the wall:

- Treat `ciphertext` and every key as data only. Never pass them to `eval`, `new Function`,
  `setTimeout` with a string, a shell, or a file path.
- If you add a Python or server part later, never build shell commands from input
  (no `shell=True`, no `os.system`), and keep the same size limits on the server side, because
  anyone can call a server directly and skip the frontend.
- Keys arrive as A to Z only. If you ever accept other characters, clean them in the backend too.
- Return plain strings and numbers in results. The frontend shows them as text, never as HTML.
