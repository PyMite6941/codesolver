# codesolver: frontend

Who builds what:

- **Frontend (`packages/web`)**: written for you. A terminal-zine radio: keyword packs, method chips,
  a tuner that tunes noise into text, live channel meters per worker, a scan log of every method and
  key tried, settings for themes and accessibility, and a mock backend so it runs today.
- **Backend (`packages/core`)**: yours. Build `packages/core/src/index.js` to match
  `packages/web/CONTRACT.md`, and the frontend switches from the mock to your code by itself.

## Run it

The page uses plain ES modules, so no build step is needed yet. Serve the **repo root**
(so the frontend can reach `packages/core`) and open the web folder:

```
python3 -m http.server 8000
```

Then open http://localhost:8000/packages/web/

Opening `index.html` straight from disk won't work, because browsers block module imports
from `file://` pages.

## Deploy on Vercel

The site is plain static files, so there is no build step.

1. In Vercel, choose Add New, then Project, and import the `codesolver` repo.
2. Framework Preset: **Other**. Leave the build and output settings empty.
3. Deploy. Visiting `/` sends you to `/packages/web/`.

`vercel.json` adds security headers to every page, including a Content Security Policy that only
allows this site's own scripts and styles (no inline code, no outside servers). It already allows
WebAssembly (`'wasm-unsafe-eval'`) and workers, so your C engine and worker pool will run without
changes. The site is also cross-origin isolated (`Cross-Origin-Opener-Policy: same-origin` plus
`Cross-Origin-Embedder-Policy: require-corp`), which turns on `SharedArrayBuffer`, so a C engine
built with Emscripten threads (`-pthread`) works too. Check it in the browser console with
`crossOriginIsolated`, which should print `true`. If you ever load something from another site (a font, an API), add that site to the policy.

Until `packages/core/src/index.js` exists, the deployed page runs in demo mode with a banner.

## Run tests

```
npm test
```

Uses Node's built-in test runner; nothing to install.

## Files

| File | Job |
| --- | --- |
| `web/index.html` | Page layout, settings dialog |
| `web/src/styles.css` | Every color and size as a variable; six themes |
| `web/src/settings.js` | Load, save and apply settings (localStorage) |
| `web/src/controller.js` | Key parsing, lore list, progress throttling, pause on hidden tab |
| `web/src/app.js` | Draws progress and results; the file a new look changes most |
| `web/src/backend.js` | Finds your backend, falls back to the mock |
| `web/src/mock-solver.js` | Placeholder results only; never decodes |
| `web/src/packs/` | Keyword packs (band top 100, classic keys, Gravity Falls); add a franchise by copying one |
| `web/src/methods.js` | Method names and tags shown on chips, the log and results |
| `web/src/sanitize.js` | Input cleaning and size limits for every box, saved setting and backend result |
| `web/src/boot.js` | Applies the saved theme before the page paints |
| `web/test/` | Tests for the input cleaning |
| `web/CONTRACT.md` | Exactly what your backend must export |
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
