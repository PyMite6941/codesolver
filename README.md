# codesolver

Two halves:

- **Frontend (`packages/web`)**: a terminal-zine radio: keyword packs, method chips,
  a tuner that tunes noise into text, live channel meters per worker, a scan log of every method and
  key tried, settings for themes and accessibility, and a mock backend used only if the real one can't load.
- **Backend (`packages/core`)**: decodes in the browser with Web Workers; nothing is sent to a server.
  Six keyword methods (Vigenère, Beaufort, Autokey, keyword alphabet, Playfair, columnar) and eleven that
  need no keyword (Caesar, Atbash, A1Z26, Morse, binary, tap code, cryptograms and more), ranked by how
  much each result reads like English. The two halves meet in `packages/web/CONTRACT.md`.

## Parallel or sequential

Settings, Processing picks how a scan runs. Both give the same results.

- **Parallel** (default): several workers share the tries. Power sets how many: Saver 1, Balanced
  half the cores, Max all but one.
- **Sequential**: one worker, one try after another in order. Power has no effect.

Either one can be changed during a scan. The rule lives in `packages/core/src/plan.js`.

## Run it

Needs Node.js 22 or newer. Nothing to install or build.

```
npm start
```

Then open http://localhost:8000/

## Learn more

- [Docs](docs/README.md): using the app, how it works, how to extend it
- [Practice puzzles](tests/README.md): twenty-one coded texts, images, videos and sounds to solve

## Deploy on Vercel

The site is plain static files, so there is no build step.

1. In Vercel, choose Add New, then Project, and import the `codesolver` repo.
2. Framework Preset: **Other**. Leave the build and output settings empty.
3. Deploy. Visiting `/` sends you to `/packages/web/`.

`vercel.json` adds security headers to every page, including a Content Security Policy that only
allows this site's own scripts and styles (no inline code, no outside servers). It already allows
WebAssembly (`'wasm-unsafe-eval'`) and workers, so the text reader and worker pool run. The site is also cross-origin isolated (`Cross-Origin-Opener-Policy: same-origin` plus
`Cross-Origin-Embedder-Policy: require-corp`), which turns on `SharedArrayBuffer`, so a C engine
built with Emscripten threads (`-pthread`) works too. Check it in the browser console with
`crossOriginIsolated`, which should print `true`. If you ever load something from another site (a font,
an API), add that site to the policy.

If `packages/core` can't load, the page runs in demo mode with a banner.

## Run tests

```
npm test
```

Uses Node's built-in test runner; nothing to install.

## Files

| File | Job |
| --- | --- |
| `core/src/index.js` | What the web app imports: `createSolver`, `getCapabilities`, `workerCount`, `countTries` |
| `core/src/ciphers.js` | The six keyword decoders, and text to letters and back |
| `core/src/keyless.js` | The methods that need no keyword |
| `core/src/cryptogram.js` | Works out an unknown swapped alphabet |
| `core/src/score.js` | English score from 0 to 1 |
| `core/src/trigrams.js` | Generated letter statistics; rebuild with `core/tools/build-trigrams.mjs` |
| `core/src/plan.js` | Settings to number of workers |
| `core/src/solver.js` | Shares work out, merges results, stop, pause, live setting changes |
| `core/src/chunk.js`, `worker.js` | What each worker runs |
| `core/test/` | Tests for the decoders and the solver |
| `web/index.html` | Page layout, settings dialog |
| `web/src/styles.css` | Every color and size as a variable; six themes |
| `web/src/settings.js` | Load, save and apply settings (localStorage) |
| `web/src/controller.js` | Key parsing, lore list, progress throttling, pause on hidden tab |
| `web/src/app.js` | Draws progress and results; the file a new look changes most |
| `web/src/backend.js` | Finds your backend, falls back to the mock |
| `web/src/mock-solver.js` | Placeholder results only; never decodes |
| `web/src/media-input.js` | The Text, Image, Video and Audio headers |
| `web/src/media/` | Reads codes out of images, videos and sound, on the device |
| `web/vendor/tesseract/` | Text recognition engine (Apache-2.0), copied by `npm run copy-ocr` |
| `web/src/packs/` | Keyword packs (band top 100, classic keys, Gravity Falls); add a franchise by copying one |
| `web/src/methods.js` | Method names and tags shown on chips, the log and results |
| `web/src/sanitize.js` | Input cleaning and size limits for every box, saved setting and backend result |
| `web/src/boot.js` | Applies the saved theme before the page paints |
| `web/test/` | Tests for input cleaning, the run controller and media reading |
| `web/CONTRACT.md` | Exactly what your backend must export |
| `scripts/serve.mjs` | Local server with the same security headers as Vercel |
| `vercel.json` | Hosting config and security headers |

## Accessibility built in

- Themes: match device, paper (light), night shift (dark), yellow tape, red tape, high contrast
- Retro effects (scanlines, static) switch off with Reduce motion or the device setting
- Text size up to 200%, easier-to-read font and spacing, extra line spacing
- Reduce motion (also follows the device setting), screen reader progress messages
- Full keyboard use, visible focus ring, skip link, 44 px tap targets
- Results are built with `textContent`, never `innerHTML`, so decoded text can't inject HTML

## Input safety

- Nothing typed is ever run: no `eval`, no `innerHTML`, no shell. Text is only shown as text.
- Keys keep only the letters A to Z, so a key can't carry code, a path or a command.
- Hidden characters (zero-width, right-to-left overrides) and control characters are stripped,
  and the scan log says when the cleaner removed or cut something.
- Size limits stop a huge paste from freezing the laptop: 100,000 characters of coded text,
  20,000 keywords, 64 letters per key.
- Saved settings are rebuilt from known values on every load, so edited storage can't inject anything.
- Results from the backend are checked before they are drawn.
- The security policy in `vercel.json` blocks inline scripts and outside servers as a second layer.
