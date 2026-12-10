#!/usr/bin/env node
/**
 * Capture eval: run the real pipeline over the 40 fixtures and score each draft.
 *   npm run eval:capture -- --mode parser [--gate]   offline (LLM skipped): parser for PDFs, OCR for images
 *   npm run eval:capture -- --mode live              uses OPENAI_API_KEY (a few cents per run)
 * Writes docs/evals/capture-<mode>-<date>.md and .json. --gate exits 1 if PDF ingredient F1
 * falls below gate.json.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runCapturePipeline } from "../../src/lib/capture/pipeline.js";
import { extractPdfText } from "../../src/lib/capture/pdfText.js";
import { ocrImage, shutdownOcr } from "../../src/lib/capture/ocr.js";
import { resolveLLMConfig } from "../../src/routes/capture.js";
import { PANTRY_INGREDIENTS } from "../../prisma/seed-recipes-data.js";
import { aggregate, scoreDocument } from "./score.js";
import { reportProvenance } from "./provenance.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(here, "fixtures");
const REPORT_DIR = path.resolve(here, "../../../docs/evals");

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith("--") ? v : true;
}

const mode = arg("mode", "parser");
const gate = Boolean(arg("gate", false));
if (!["parser", "live"].includes(mode)) {
  console.error("--mode must be parser or live");
  process.exit(2);
}

const llm = mode === "live" ? resolveLLMConfig({ ...process.env, CAPTURE_FAULT: "" }) : null;
if (mode === "live" && !llm) {
  console.error("Live mode needs OPENAI_API_KEY (and ASSISTANT_MODE not set to mock) in api/.env");
  process.exit(2);
}

// Same ids the seed would assign if the catalog were created in list order; matching only needs names.
const catalog = PANTRY_INGREDIENTS.map((name, i) => ({ id: i + 1, name }));
const manifest = JSON.parse(fs.readFileSync(path.join(FIXTURES, "manifest.json"), "utf8"));

async function runOne(entry) {
  const truth = JSON.parse(fs.readFileSync(path.join(FIXTURES, `${entry.id}.json`), "utf8"));
  const buf = fs.readFileSync(path.join(FIXTURES, entry.file));
  const started = Date.now();
  const res = await runCapturePipeline(buf, { catalog, llm, deps: { extractPdfText, ocrImage } });
  const ms = Date.now() - started;
  const matched = res.draft.ingredients.filter((i) => i.matched).length;
  return {
    id: entry.id,
    type: entry.type,
    source: res.source,
    ms,
    attempts: res.attempts,
    catalogMatchRate: res.draft.ingredients.length ? matched / res.draft.ingredients.length : 0,
    score: scoreDocument(truth, res.draft),
    draft: res.draft,
  };
}

async function runAll() {
  const rows = new Array(manifest.length);
  // OCR shares one worker, so images run one at a time; live LLM calls run 4 at a time.
  const concurrency = mode === "live" ? 4 : 1;
  let next = 0;
  async function worker() {
    while (next < manifest.length) {
      const k = next++;
      rows[k] = await runOne(manifest[k]);
      process.stdout.write(`${rows[k].id}:${rows[k].source} `);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  process.stdout.write("\n");
  return rows;
}

const pct = (x) => `${(x * 100).toFixed(1)}%`;
const f2 = (x) => x.toFixed(2);

function markdown(rows, agg, meta) {
  const line = (label, s) =>
    `| ${label} | ${s.n} | ${pct(s.titleAcc)} | ${f2(s.ingP)} | ${f2(s.ingR)} | ${f2(s.ingF1)} | ${pct(s.amountAcc)} | ${pct(s.instructionsAcc)} | ${s.p50Ms} | ${s.p95Ms} |`;
  const types = { pdf: "PDF (text layer)", image_clean: "Image, clean", image_degraded: "Image, degraded" };
  const failures = rows.filter((r) => r.score.ingF1 < 1 || !r.score.titleOk || !r.score.instructionsOk || r.score.amountAcc < 1);
  return [
    `# Capture eval — ${meta.mode} — ${meta.date}`,
    "",
    `- Mode: **${meta.mode}**${meta.model ? ` (model \`${meta.model}\`)` : " (LLM skipped: PDF → rule-based parser, image → tesseract OCR + parser)"}`,
    `- Fixtures: ${rows.length} synthetic documents generated from the seeded recipes (\`api/evals/capture/fixtures\`)`,
    `- Commit: \`${meta.commit}\``,
    "",
    "| Slice | n | Title | Ingr. P | Ingr. R | Ingr. F1 | Amounts | Instructions | p50 ms | p95 ms |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...Object.keys(types).filter((t) => agg.byType[t]).map((t) => line(types[t], agg.byType[t])),
    line("**All**", agg.overall),
    "",
    `Sources: ${Object.entries(agg.bySource).map(([k, v]) => `${k} ${v}`).join(", ")}`,
    "",
    ...(meta.mode === "parser"
      ? [
          "> The PDF fixtures use the two layouts the rule-based parser was written for, so the PDF row is a regression",
          "> check (CI gate), not evidence the parser handles arbitrary PDFs. The image rows are tesseract OCR + parser.",
          "",
        ]
      : [
          "> Fixtures are synthetic and cleanly typeset (the degraded photos have mild rotation, blur and noise). Real photos",
          "> will score lower; treat this as an end-to-end check of the pipeline, not production accuracy.",
          "",
        ]),
    "Metrics: title = normalized exact match; ingredient P/R/F1 on normalized names, averaged per document;",
    "amounts = exact (normalized) on matched names; instructions = token-set F1 ≥ 0.8; latency is the full pipeline per document.",
    "",
    `## Documents not scored perfectly (${failures.length})`,
    "",
    ...(failures.length
      ? [
          "| id | type | source | title | F1 | amounts | instructions |",
          "|---|---|---|---|---|---|---|",
          ...failures.map(
            (r) =>
              `| ${r.id} | ${r.type} | ${r.source} | ${r.score.titleOk ? "ok" : "✗"} | ${f2(r.score.ingF1)} | ${pct(r.score.amountAcc)} | ${r.score.instructionsOk ? "ok" : "✗"} |`
          ),
        ]
      : ["None."]),
    "",
  ].join("\n");
}

async function main() {
  const rows = await runAll();
  await shutdownOcr();
  const agg = aggregate(rows);
  const date = new Date().toISOString().slice(0, 10);
  const { commit, dirty } = reportProvenance();
  if (dirty) console.warn("WARNING: uncommitted changes — this report is marked -dirty and shouldn't be cited.");
  const meta = { mode, date, model: llm?.model ?? null, commit };

  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const base = path.join(REPORT_DIR, `capture-${mode}-${date}`);
  fs.writeFileSync(`${base}.json`, `${JSON.stringify({ meta, aggregate: agg, rows }, null, 2)}\n`);
  fs.writeFileSync(`${base}.md`, markdown(rows, agg, meta));
  console.log(`Report: ${path.relative(process.cwd(), base)}.md`);
  console.log(JSON.stringify(agg.byType, null, 1));

  if (gate) {
    const { GATE_PDF_ING_F1 } = JSON.parse(fs.readFileSync(path.join(here, "gate.json"), "utf8"));
    const f1 = agg.byType.pdf?.ingF1 ?? 0;
    if (f1 < GATE_PDF_ING_F1) {
      console.error(`GATE FAILED: PDF ingredient F1 ${f1.toFixed(3)} < ${GATE_PDF_ING_F1}`);
      process.exit(1);
    }
    console.log(`Gate passed: PDF ingredient F1 ${f1.toFixed(3)} ≥ ${GATE_PDF_ING_F1}`);
  }
}

main().catch(async (e) => {
  console.error(e);
  await shutdownOcr();
  process.exit(1);
});
