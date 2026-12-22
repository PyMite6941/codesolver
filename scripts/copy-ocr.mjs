// Copies the OCR engine (Tesseract, Apache-2.0) out of node_modules into the site, so photos are read
// on the device and nothing loads from another server. Run after changing its version:
//   npm install && npm run copy-ocr
import { copyFileSync, mkdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const out = new URL('packages/web/vendor/tesseract/', root);
mkdirSync(out, { recursive: true });
for (const [from, to] of [
  ['tesseract.js/dist/tesseract.esm.min.js', 'tesseract.esm.min.js'],
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['tesseract.js/LICENSE.md', 'LICENSE.md'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz'],
]) {
  copyFileSync(new URL(`node_modules/${from}`, root), new URL(to, out));
  console.log(to);
}
