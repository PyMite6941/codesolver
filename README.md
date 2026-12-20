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
| `web/CONTRACT.md` | Exactly what your backend must export |

## Accessibility built in

- Themes: match device, paper (light), night shift (dark), yellow tape, red tape, high contrast
- Retro effects (scanlines, static) switch off with Reduce motion or the device setting
- Text size up to 200%, easier-to-read font and spacing, extra line spacing
- Reduce motion (also follows the device setting), screen reader progress messages
- Full keyboard use, visible focus ring, skip link, 44 px tap targets
- Results are built with `textContent`, never `innerHTML`, so decoded text can't inject HTML
