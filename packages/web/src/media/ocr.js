// Reads text from pictures with Tesseract, on this device. The engine is about 7 MB and is only
// fetched the first time a photo or video is used, so text-only visits stay light.

const VENDOR = new URL('../../vendor/tesseract/', import.meta.url).href;

async function startReader() {
  const { createWorker } = (await import('../../vendor/tesseract/tesseract.esm.min.js')).default;
  return createWorker('eng', 1, {
    workerPath: `${VENDOR}worker.min.js`,
    corePath: `${VENDOR}tesseract-core-simd-lstm.wasm.js`,
    langPath: VENDOR.slice(0, -1),
    workerBlobURL: false,
    cacheMethod: 'none',       // leave nothing behind in browser storage
  }, {
    load_system_dawg: '0',     // no dictionary: coded text isn't words, and "fixing" it would break it
    load_freq_dawg: '0',
  });
}

// A few readers that share a queue of pictures. count 1 reads one after another.
export class OcrPool {
  #readers = []; #idle = []; #queue = []; #closed = false;

  static async open(count) {
    const pool = new OcrPool();
    const started = await Promise.allSettled(Array.from({ length: count }, startReader));
    pool.#readers = started.filter((s) => s.status === 'fulfilled').map((s) => s.value);
    pool.#idle = [...pool.#readers];
    if (!pool.#readers.length) throw new Error('The text reader could not load. Check your connection and try again.');
    return pool;
  }

  // canvas → { text, confidence }
  async read(canvas) {
    const reader = this.#idle.pop() ?? await new Promise((resolve, reject) => this.#queue.push({ resolve, reject }));
    try {
      const { data } = await reader.recognize(canvas);
      return { text: data.text, confidence: data.confidence };
    } finally {
      const next = this.#queue.shift();
      if (next) next.resolve(reader); else this.#idle.push(reader);
    }
  }

  close() {
    if (this.#closed) return;
    this.#closed = true;
    for (const { reject } of this.#queue.splice(0)) reject(new Error('closed'));
    for (const r of this.#readers) r.terminate();
  }
}
