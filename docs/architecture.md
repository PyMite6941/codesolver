# Architecture

A static site with no server code. Plain ES modules, no build step.

```mermaid
flowchart LR
  T[Text] --> B[Text box]
  P[Photo] --> O[OCR readers]
  V[Video] --> F[Frames] --> O
  O --> B
  B --> R[Runner]
  K[Keywords and packs] --> R
  R --> S[Solver]
  S --> W1[Worker]
  S --> W2[Worker]
  W1 --> S
  W2 --> S
  S --> D[Results]
```

## Folders

| Folder | What it is |
| --- | --- |
| `packages/core` | Decoding: ciphers, scoring, the worker pool. Knows nothing about the page |
| `packages/web` | The page, settings, keyword packs, image, video and audio reading |
| `packages/web/vendor/tesseract` | OCR engine, copied by `npm run copy-ocr`. Don't edit |
| `scripts` | Local server and the vendor copy |
| `tests` | Practice puzzles for people; also checked by `npm test` |

The two packages meet only at [the contract](../packages/web/CONTRACT.md).

## A scan

1. `controller.js` cleans the keywords, own guesses first, and starts a solver.
2. `solver.js` asks `plan.js` how many workers the settings allow. That is the only place that decides it.
3. Tries are numbered: every method for the first key, then every method for the second, and so on.
   Workers are given chunks of about 40 ms and ask for more when done.
4. Each worker (`chunk.js`) decodes, scores, and returns only tries good enough for the current top ten.
5. The solver merges them. Equal scores go to the lower number, so the result doesn't depend on timing.

Workers that finish a scan are kept for the next one. Stopping ends the workers at once. Pausing hands out no new chunks.

## Scoring

`score.js` averages how common each run of three letters is in English, then maps it to 0 to 1.
The table in `trigrams.js` was counted from the King James Bible (public domain) and holds only counts.

## Reading media

`read-media.js` shrinks or enlarges the picture, turns it gray, and flips light-on-dark. `ocr.js` runs one
or more Tesseract readers with the dictionary off, since coded text isn't words. For videos,
`readings.js` merges the frames into one message.

## Safety

- Input is cleaned in `sanitize.js`, and the solver checks its limits again.
- Text is only shown with `textContent`; nothing typed is run.
- The security policy in `vercel.json` allows only the site's own files. `npm start` sends the same policy.
