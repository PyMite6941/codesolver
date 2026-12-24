# Getting started

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```
git clone https://github.com/PyMite6941/codesolver.git
cd codesolver
npm start
```

Open <http://localhost:8000/>. There is nothing to install or build. Opening `index.html` by
double-clicking it does not work, because browsers block modules on `file://` pages.

## Solve a message

1. Under **Transmission**, leave **Text** selected and paste this:

   ```
   LXFOPV EF RNHR
   ```

2. Under **Keywords**, type `lemon`.
3. Under **Methods**, leave everything as it is.
4. Press **Start scanning**.

The top result is `ATTACK AT DAWN`, with the key `LEMON`.

## When you don't know the key

Tick one or more keyword packs. Your own guesses are always tried first. Words you want to keep go in
**Your own pack**, which is saved in this browser only.

## When you don't know the method

Many codes need no keyword at all, and most of those are already ticked. Tick the rest too. The line under the keywords shows how many tries that makes.

## Reading the results

- **Signal** runs from 0 to 1 and says how much the text looks like English. Real messages usually
  score above 0.9.
- **Cryptogram** and **Hidden letters** score lower on short messages, because they often find words by luck.
- Under about 12 letters the signal is a weak clue, since short nonsense can look like English by luck.
- The **dial** steps through the best ten guesses, and **Copy** copies one.

Next: the [practice puzzles](../tests/README.md).
