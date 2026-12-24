# Contributing

## Run and test

```
npm start     # http://localhost:8000/, set PORT to change it
npm test      # Node's own test runner
```

Neither needs `npm install`. It is only for updating the OCR engine.

## Add a keyword pack

Copy a file in `packages/web/src/packs/`, change its id, name, blurb and words, and add it to `index.js`
there. Spaces, accents and capitals are cleaned for you.

## Add a method

1. Add a decoder to `CIPHERS` in `packages/core/src/ciphers.js`. It gets letters as numbers from 0 to 25.
   Set `keepsLayout` to true if every letter stays in its place.
2. Add its id, name and tag to `packages/web/src/methods.js`.
3. Add a test with a published example, not one made with your own code.

A method that needs no keyword goes in `KEYLESS` in `packages/core/src/keyless.js` instead: a list of labels and a
`solve` that returns the message or `null`. Mark it `keyless: true` in `methods.js`.

## Add a practice puzzle

Edit the list in `tests/make_puzzles.py`, run it, and add a row with a hint to `tests/README.md`.

## Update the OCR engine

Change the version in `package.json`, then:

```
npm install
npm run copy-ocr
```

Commit the changed files in `packages/web/vendor/tesseract`, then try the photo and video puzzles in a browser,
because `npm test` can't cover those.

## Deploy

On Vercel, import the repo with the **Other** preset and empty build settings. `vercel.json` handles the rest.
