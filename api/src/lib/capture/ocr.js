/**
 * OCR fallback for photos. tesseract.js is imported lazily so it only costs memory when used,
 * and English data loads from a committed folder (no runtime download).
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_TESSDATA = path.resolve(here, "../../../evals/capture/tessdata");

let workerPromise = null;

async function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import("tesseract.js");
      return createWorker("eng", 1, {
        langPath: process.env.CAPTURE_TESSDATA_DIR || DEFAULT_TESSDATA,
        cacheMethod: "none",
        gzip: false,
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
  const { data } = await worker.recognize(buf);
  return data.text || "";
}

/** For scripts (evals) so the process can exit. */
export async function shutdownOcr() {
  if (!workerPromise) return;
  const worker = await workerPromise.catch(() => null);
  workerPromise = null;
  await worker?.terminate();
}
