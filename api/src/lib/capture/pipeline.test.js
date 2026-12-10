import { describe, expect, it, vi } from "vitest";
import { LARGE_PHOTO_WARNING, runCapturePipeline, SCANNED_PDF_WARNING } from "./pipeline.js";

const PDF = Buffer.from("%PDF-1.7 fake");
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const catalog = [
  { id: 7, name: "Garlic" },
  { id: 9, name: "Rice" },
];
const TEXT = "Garlic Rice\nIngredients\n2 cloves garlic\n1 cup rice\nInstructions\nCook the rice.";
const LLM_DRAFT = {
  title: "Garlic Rice",
  instructions: "Cook the rice.",
  ingredients: [
    { name: "garlic", amount: "2 cloves" },
    { name: "rice", amount: "1 cup" },
  ],
};
const llm = { enabled: true, apiKey: "k", model: "m", timeoutMs: 100, fault: null };

function deps(overrides = {}) {
  return {
    extractPdfText: vi.fn(async () => TEXT),
    ocrImage: vi.fn(async () => TEXT),
    extractWithLLM: vi.fn(async ({ kind }) => ({
      draft: LLM_DRAFT,
      attempts: [{ stage: kind === "image" ? "llm-vision" : "llm-text", outcome: "ok", ms: 5 }],
    })),
    ...overrides,
  };
}

const failedLLM = vi.fn(async ({ kind }) => ({
  draft: null,
  attempts: [
    { stage: kind === "image" ? "llm-vision" : "llm-text", outcome: "timeout", ms: 100 },
    { stage: kind === "image" ? "llm-vision" : "llm-text", outcome: "timeout", ms: 100 },
  ],
}));

describe("runCapturePipeline", () => {
  it("uses the LLM on PDF text and links catalog ids", async () => {
    const d = deps();
    const res = await runCapturePipeline(PDF, { catalog, llm, deps: d });
    expect(res.source).toBe("llm-text");
    expect(d.extractWithLLM).toHaveBeenCalledWith(expect.objectContaining({ kind: "text", text: TEXT }));
    expect(res.draft.ingredients.map((i) => i.ingredientId)).toEqual([7, 9]);
    expect(res.warnings).toEqual([]);
  });

  it("falls back to the parser when the LLM fails on a PDF", async () => {
    const res = await runCapturePipeline(PDF, { catalog, llm, deps: deps({ extractWithLLM: failedLLM }) });
    expect(res.source).toBe("parser");
    expect(res.attempts.map((a) => `${a.stage}:${a.outcome}`)).toEqual([
      "llm-text:timeout",
      "llm-text:timeout",
      "parser:ok",
    ]);
    expect(res.draft.title).toBe("Garlic Rice");
    expect(res.draft.ingredients[0]).toEqual({ name: "garlic", amount: "2 cloves", ingredientId: 7, matched: true });
  });

  it("sends a scanned PDF straight to manual entry", async () => {
    const d = deps({ extractPdfText: vi.fn(async () => "  \n 12 \n") });
    const res = await runCapturePipeline(PDF, { catalog, llm, deps: d });
    expect(res.source).toBe("manual");
    expect(res.warnings).toEqual([SCANNED_PDF_WARNING]);
    expect(d.extractWithLLM).not.toHaveBeenCalled();
    expect(res.draft).toEqual({ title: "", instructions: "", ingredients: [] });
  });

  it("treats a PDF that cannot be read as manual", async () => {
    const d = deps({ extractPdfText: vi.fn(async () => { throw new Error("bad xref"); }) });
    const res = await runCapturePipeline(PDF, { catalog, llm, deps: d });
    expect(res.source).toBe("manual");
    expect(res.warnings.length).toBe(1);
  });

  it("uses vision for images", async () => {
    const d = deps();
    const res = await runCapturePipeline(PNG, { catalog, llm, deps: d });
    expect(res.source).toBe("llm-vision");
    const call = d.extractWithLLM.mock.calls[0][0];
    expect(call.kind).toBe("image");
    expect(call.imageDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(d.ocrImage).not.toHaveBeenCalled();
  });

  it("falls back to OCR + parser when vision fails", async () => {
    const res = await runCapturePipeline(PNG, { catalog, llm, deps: deps({ extractWithLLM: failedLLM }) });
    expect(res.source).toBe("ocr-parser");
    expect(res.attempts.at(-1)).toMatchObject({ stage: "ocr-parser", outcome: "ok" });
  });

  it("ends in manual when OCR throws", async () => {
    const d = deps({ extractWithLLM: failedLLM, ocrImage: vi.fn(async () => { throw new Error("worker died"); }) });
    const res = await runCapturePipeline(PNG, { catalog, llm, deps: d });
    expect(res.source).toBe("manual");
    expect(res.attempts.at(-1)).toMatchObject({ stage: "ocr-parser", outcome: "error" });
  });

  it("counts an empty parser result as a failure", async () => {
    const d = deps({ extractWithLLM: failedLLM, ocrImage: vi.fn(async () => "blurry nonsense") });
    const res = await runCapturePipeline(PNG, { catalog, llm, deps: d });
    expect(res.source).toBe("manual");
    expect(res.attempts.at(-1)).toMatchObject({ stage: "ocr-parser", outcome: "empty" });
  });

  it("skips the LLM stage in mock mode", async () => {
    const d = deps();
    const res = await runCapturePipeline(PDF, { catalog, llm: null, deps: d });
    expect(d.extractWithLLM).not.toHaveBeenCalled();
    expect(res.source).toBe("parser");
    expect(res.attempts[0]).toEqual({ stage: "llm-text", outcome: "skipped", ms: 0 });
  });

  it("does not OCR photos above the pixel cap (review I1)", async () => {
    const big = Buffer.alloc(33);
    PNG.copy(big, 0);
    big.writeUInt32BE(13, 8);
    big.write("IHDR", 12, "ascii");
    big.writeUInt32BE(6000, 16);
    big.writeUInt32BE(6000, 20);
    const d = deps({ extractWithLLM: failedLLM });
    const res = await runCapturePipeline(big, { catalog, llm, deps: d });
    expect(d.ocrImage).not.toHaveBeenCalled();
    expect(res.source).toBe("manual");
    expect(res.warnings).toEqual([LARGE_PHOTO_WARNING]);
    expect(res.attempts.at(-1)).toMatchObject({ stage: "ocr-parser", outcome: "skipped" });
  });

  it("times out a hung OCR call and ends in manual (review I1)", async () => {
    const d = deps({ extractWithLLM: failedLLM, ocrImage: vi.fn(() => new Promise(() => {})) });
    const res = await runCapturePipeline(PNG, { catalog, llm, deps: d, limits: { ocrTimeoutMs: 20 } });
    expect(res.source).toBe("manual");
    expect(res.attempts.at(-1)).toMatchObject({ stage: "ocr-parser", outcome: "timeout" });
  });

  it("times out a hung PDF text extraction (review I1)", async () => {
    const d = deps({ extractPdfText: vi.fn(() => new Promise(() => {})) });
    const res = await runCapturePipeline(PDF, { catalog, llm, deps: d, limits: { pdfTimeoutMs: 20 } });
    expect(res.source).toBe("manual");
    expect(d.extractWithLLM).not.toHaveBeenCalled();
  });

  it("routes PNG bytes as an image even when nothing else says so (review m8)", async () => {
    const d = deps();
    const res = await runCapturePipeline(PNG, { catalog, llm, deps: d });
    expect(d.extractPdfText).not.toHaveBeenCalled();
    expect(res.source).toBe("llm-vision");
  });

  it("rejects unsupported bytes", async () => {
    await expect(runCapturePipeline(Buffer.from("plain text"), { catalog, llm, deps: deps() })).rejects.toMatchObject({
      code: "UNSUPPORTED_TYPE",
    });
  });
});
