/**
 * OCR fallback for photos. tesseract.js is imported lazily so it only costs memory when used,
 * and English data loads from the @tesseract.js-data/eng package (no runtime download).
 */
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const DEFAULT_TESSDATA = path.join(path.dirname(require.resolve("@tesseract.js-data/eng/package.json")), "4.0.0_best_int");

let workerPromise = null;

async function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import("tesseract.js");
      return createWorker("eng", 1, {
        langPath: process.env.CAPTURE_TESSDATA_DIR || DEFAULT_TESSDATA,
        cacheMethod: "none",
        gzip: true,
      });
    })().catch((e) => {
      workerPromise = null;
      throw e;
    });
  }
  return workerPromise;
}

/** @param {Buffer} buf @returns {Promise<string>} */
export async function ocrImage(buf) {
  const worker = await getWorker();
  try {
    const { data } = await worker.recognize(buf);
    return data.text || "";
  } catch (e) {
    // A failed recognize can leave the worker unusable; start fresh next time.
    await shutdownOcr();
    throw e;
  }
}

/** For scripts (evals) so the process can exit. */
export async function shutdownOcr() {
  if (!workerPromise) return;
  const worker = await workerPromise.catch(() => null);
  workerPromise = null;
  await worker?.terminate();
}
