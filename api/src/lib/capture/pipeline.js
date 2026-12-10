/**
 * Capture pipeline: bytes → draft recipe, with a fallback chain that always ends in something usable.
 *   PDF:   text layer → LLM (text) → rule-based parser → manual
 *   Image: LLM (vision) → OCR + parser → manual
 * Every stage is recorded in `attempts` and wrapped in an OpenTelemetry span.
 */
import { detectFileType, imageMime } from "./detect.js";
import { parseRecipeText } from "./parser.js";
import { matchIngredients } from "./matcher.js";
import { validateDraft } from "./validate.js";
import { extractWithLLM as defaultExtractWithLLM } from "./llmExtract.js";
import { withSpan } from "../tracing.js";

export const SCANNED_PDF_WARNING = "Scanned PDF has no text layer; please enter the recipe manually.";
export const UNREADABLE_PDF_WARNING = "This PDF could not be read; please enter the recipe manually.";
export const MANUAL_WARNING = "We couldn't read this recipe automatically; please fill in the card.";

const MIN_PDF_TEXT_CHARS = 40;
const EMPTY_DRAFT = { title: "", instructions: "", ingredients: [] };

function parsedOrNull(text) {
  const checked = validateDraft(parseRecipeText(text));
  if (!checked.ok) return null;
  const d = checked.draft;
  return d.ingredients.length || d.instructions ? d : null;
}

async function runLLM(llm, deps, args, attempts) {
  const stage = args.kind === "image" ? "llm-vision" : "llm-text";
  if (!llm?.enabled) {
    attempts.push({ stage, outcome: "skipped", ms: 0 });
    return null;
  }
  const extract = deps.extractWithLLM || defaultExtractWithLLM;
  return withSpan("capture.llm", { "capture.stage": stage, "llm.model": llm.model }, async (span) => {
    const res = await extract({
      ...args,
      apiKey: llm.apiKey,
      model: llm.model,
      timeoutMs: llm.timeoutMs,
      fault: llm.fault,
      fetchImpl: deps.fetchImpl,
      sleep: deps.sleep,
    });
    attempts.push(...res.attempts);
    span.setAttribute("llm.attempts", res.attempts.length);
    span.setAttribute("llm.outcome", res.attempts.at(-1)?.outcome ?? "none");
    res.attempts.forEach((a, i) =>
      span.addEvent("llm.attempt", { attempt: i + 1, outcome: a.outcome, ms: a.ms, ...(a.status ? { status: a.status } : {}) })
    );
    return res.draft;
  });
}

async function runFallback(stage, attempts, produceText) {
  return withSpan("capture.fallback", { "capture.stage": stage }, async (span) => {
    const started = Date.now();
    try {
      const draft = parsedOrNull(await produceText());
      const outcome = draft ? "ok" : "empty";
      attempts.push({ stage, outcome, ms: Date.now() - started });
      span.setAttribute("capture.outcome", outcome);
      return draft;
    } catch (e) {
      attempts.push({ stage, outcome: "error", ms: Date.now() - started });
      span.setAttribute("capture.outcome", "error");
      span.recordException(e);
      return null;
    }
  });
}

/**
 * @param {Buffer} buf
 * @param {{
 *   catalog: { id: number, name: string }[],
 *   llm: { enabled: boolean, apiKey: string, model: string, timeoutMs: number, fault: string | null } | null,
 *   deps: { extractPdfText: (b: Buffer) => Promise<string>, ocrImage: (b: Buffer) => Promise<string>,
 *           extractWithLLM?: Function, fetchImpl?: typeof fetch, sleep?: Function },
 * }} opts
 * @returns {Promise<{ draft: object, source: string, attempts: object[], warnings: string[] }>}
 */
export async function runCapturePipeline(buf, { catalog, llm, deps }) {
  return withSpan("capture.extract", { "capture.bytes": buf.length }, async (root) => {
    const kind = await withSpan("capture.detect", {}, async (span) => {
      const k = detectFileType(buf);
      span.setAttribute("capture.kind", k ?? "unsupported");
      return k;
    });
    if (!kind) {
      const err = new Error("Unsupported file type");
      err.code = "UNSUPPORTED_TYPE";
      throw err;
    }
    root.setAttribute("capture.kind", kind);

    const attempts = [];
    const warnings = [];
    let draft = null;
    let source = "manual";

    if (kind === "pdf") {
      let text = null;
      await withSpan("capture.pdf_text", {}, async (span) => {
        try {
          text = await deps.extractPdfText(buf);
          span.setAttribute("pdf.text_chars", text.replace(/\s/g, "").length);
        } catch (e) {
          span.recordException(e);
        }
      });
      if (text == null) {
        warnings.push(UNREADABLE_PDF_WARNING);
      } else if (text.replace(/\s/g, "").length < MIN_PDF_TEXT_CHARS) {
        warnings.push(SCANNED_PDF_WARNING);
      } else {
        draft = await runLLM(llm, deps, { kind: "text", text }, attempts);
        if (draft) source = "llm-text";
        else {
          draft = await runFallback("parser", attempts, async () => text);
          if (draft) source = "parser";
        }
      }
    } else {
      const imageDataUrl = `data:${imageMime(buf)};base64,${buf.toString("base64")}`;
      draft = await runLLM(llm, deps, { kind: "image", imageDataUrl }, attempts);
      if (draft) source = "llm-vision";
      else {
        draft = await runFallback("ocr-parser", attempts, () => deps.ocrImage(buf));
        if (draft) source = "ocr-parser";
      }
    }

    if (!draft) {
      if (!warnings.length) warnings.push(MANUAL_WARNING);
      root.setAttribute("capture.source", "manual");
      return { draft: { ...EMPTY_DRAFT }, source: "manual", attempts, warnings };
    }

    const ingredients = await withSpan("capture.match", {}, async (span) => {
      const lines = matchIngredients(draft.ingredients, catalog);
      const matched = lines.filter((l) => l.matched).length;
      span.setAttribute("match.matched", matched);
      span.setAttribute("match.unmatched", lines.length - matched);
      return lines;
    });
    root.setAttribute("capture.source", source);
    return { draft: { ...draft, ingredients }, source, attempts, warnings };
  });
}
