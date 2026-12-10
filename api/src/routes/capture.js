import { Router } from "express";
import multer from "multer";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { requireAuth as defaultRequireAuth } from "../middleware/auth.js";
import { detectFileType } from "../lib/capture/detect.js";
import { runCapturePipeline } from "../lib/capture/pipeline.js";
import { extractPdfText } from "../lib/capture/pdfText.js";
import { ocrImage, shutdownOcr } from "../lib/capture/ocr.js";
import { currentTraceId } from "../lib/tracing.js";

const MAX_BYTES = 8 * 1024 * 1024;
const FAULTS = new Set(["timeout", "bad_json", "http_500"]);

/**
 * Whether to mount capture at all. Off in production unless CAPTURE_ENABLED=true, so the public
 * deploy (no key, 512 MB) never runs OCR for strangers by accident.
 */
export function captureEnabled(env = process.env) {
  const flag = String(env.CAPTURE_ENABLED || "").toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return env.NODE_ENV !== "production";
}

/**
 * LLM settings for capture, or null when the LLM stage should be skipped
 * (mock mode, no key, or CAPTURE_LLM_ENABLED=false). Mirrors resolveChat in routes/assistant.js.
 */
export function resolveLLMConfig(env = process.env) {
  const mode = String(env.ASSISTANT_MODE || "").toLowerCase();
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (mode === "mock" || !apiKey) return null;
  if (String(env.CAPTURE_LLM_ENABLED || "").toLowerCase() === "false") return null;

  const timeout = Number.parseInt(env.CAPTURE_LLM_TIMEOUT_MS, 10);
  const fault = env.NODE_ENV !== "production" && FAULTS.has(env.CAPTURE_FAULT) ? env.CAPTURE_FAULT : null;
  return {
    enabled: true,
    apiKey,
    model: env.OPENAI_MODEL || "gpt-4o-mini",
    timeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : 15000,
    fault,
  };
}

/** Per-user count of extractions per UTC day (in memory; resets on restart). */
function createDailyLimiter(limit, now) {
  const counts = new Map();
  return function take(userId) {
    const day = new Date(now()).toISOString().slice(0, 10);
    const key = `${day}:${userId}`;
    const used = counts.get(key) || 0;
    if (used >= limit) return false;
    if (counts.size > 10000) counts.clear();
    counts.set(key, used + 1);
    return true;
  };
}

/**
 * @param {{
 *   runPipeline?: typeof runCapturePipeline,
 *   loadCatalog?: () => Promise<{ id: number, name: string }[]>,
 *   resolveLLMConfig?: () => object | null,
 *   requireAuth?: import("express").RequestHandler,
 *   now?: () => number,
 *   dailyLimit?: number,
 * }} [opts]
 */
export function createCaptureRouter({
  runPipeline = (buf, opts) =>
    runCapturePipeline(buf, { ...opts, deps: { extractPdfText, ocrImage, resetOcr: shutdownOcr } }),
  loadCatalog = () => prisma.ingredient.findMany({ select: { id: true, name: true } }),
  resolveLLMConfig: resolveLLM = () => resolveLLMConfig(),
  requireAuth = defaultRequireAuth,
  now = Date.now,
  dailyLimit = Number.parseInt(process.env.CAPTURE_DAILY_LIMIT, 10) || 20,
} = {}) {
  const router = Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1 } });
  const take = createDailyLimiter(dailyLimit, now);

  function singleFile(req, res, next) {
    upload.single("file")(req, res, (err) => {
      if (!err) return next();
      if (err.code === "LIMIT_FILE_SIZE") return res.status(413).json({ error: "File is larger than 8 MB" });
      return res.status(400).json({ error: err.message || "Upload failed" });
    });
  }

  /**
   * POST /api/capture/extract (multipart, field "file")
   * Returns a draft recipe for the user to review; nothing is saved.
   */
  router.post(
    "/extract",
    requireAuth,
    singleFile,
    asyncHandler(async (req, res) => {
      const buf = req.file?.buffer;
      if (!buf || buf.length === 0) {
        return res.status(400).json({ error: "Attach a photo or PDF in the file field" });
      }
      if (!detectFileType(buf)) {
        return res.status(415).json({ error: "Upload a PDF, JPEG, PNG or WebP file" });
      }
      if (!take(req.userId)) {
        return res.status(429).json({ error: "Daily capture limit reached; try again tomorrow" });
      }

      const catalog = await loadCatalog();
      const result = await runPipeline(buf, { catalog, llm: resolveLLM() });
      return res.json({ ...result, traceId: currentTraceId() });
    })
  );

  return router;
}

export default createCaptureRouter();
