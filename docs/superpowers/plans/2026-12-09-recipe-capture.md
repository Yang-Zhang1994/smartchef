# Recipe Capture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Signed-in users add a recipe from a photo or PDF: the AI extracts a draft, the user edits and saves it. Extraction is measured by an eval suite, traced with OpenTelemetry, and degrades through timeout → retry → parser/OCR → manual.

**Architecture:** New `api/src/lib/capture/` modules (detect, pdfText, ocr, parser, matcher, validate, llmExtract, pipeline) behind `POST /api/capture/extract`. Every external dependency (fetch, OCR, PDF text, clock) is injected so tests run offline. Client gets a `RecipeCapture` component inside `RecipeAssistantAsk`. Evals live in `api/evals/capture/`.

**Tech Stack:** Node 20 ESM JavaScript, Express 4, Prisma, multer, pdfjs-dist, tesseract.js, @opentelemetry/sdk-node, React 19, Vitest, supertest; dev-only pdfkit + sharp for fixtures.

**Spec:** `docs/superpowers/specs/2026-12-09-recipe-capture-design.md`

## Global Constraints

- Capture stays local-only: no Render env changes, no push, no deploy (Yang's go-ahead covered building, not publishing).
- OpenAI is called with plain `fetch`, never the SDK; model from `OPENAI_MODEL` (default `gpt-4o-mini`), temperature 0, `response_format: json_schema` strict.
- Upload limit 8 MB; types PDF, JPEG, PNG, WebP by magic bytes; others → 415.
- `CAPTURE_LLM_TIMEOUT_MS` default 20000; one retry on timeout, 429, 5xx, or invalid JSON, 500 ms backoff. *(Superseded in Task 9 by the drill: default 15000, timeouts not retried.)*
- `CAPTURE_DAILY_LIMIT` default 20 per user per day; `CAPTURE_LLM_ENABLED=false` skips the LLM stage.
- `CAPTURE_FAULT=timeout|bad_json|http_500` applies only when the LLM stage runs and `NODE_ENV !== "production"`.
- Scanned PDF threshold: fewer than 40 non-space characters of text.
- Draft limits: title ≤ 200 characters, instructions ≤ 20000, ≤ 100 ingredients.
- `source` values: `llm-text | llm-vision | parser | ocr-parser | manual`.
- No numbers in docs or the resume that aren't from a committed eval report. The drill is labelled a drill.

## Review Focus

- A PNG renamed `.pdf` (or any mismatched extension) is classified by its bytes, not its name → test in Task 1.
- A model reply that is valid JSON but the wrong shape (missing `ingredients`, a string instead of an array) counts as `bad_json` and triggers the retry → test in Task 2.
- A recipe whose ingredient lines have no amount ("salt") produces amount `""` in the draft, and save turns it into "to taste" → tests in Tasks 1 and 6.
- Two extracted lines that match the same catalog ingredient ("garlic", "garlic cloves") are merged on save, not rejected by `POST /api/recipes` → test in Task 6.
- An upload with no file, or an empty file, returns 400 rather than crashing → test in Task 4.

---

### Task 1: Pure capture helpers

**Files:**
- Create: `api/src/lib/capture/detect.js`, `parser.js`, `matcher.js`, `validate.js`
- Test: `api/src/lib/capture/helpers.test.js`

**Interfaces:**
- Produces:
  - `detectFileType(buf: Buffer) -> "pdf" | "image" | null`; `imageMime(buf) -> "image/png" | "image/jpeg" | "image/webp" | null`
  - `parseRecipeText(text: string) -> { title, instructions, ingredients: [{ name, amount }] }`
  - `normalizeName(s) -> string`; `matchIngredients(lines, catalog: [{ id, name }]) -> [{ name, amount, ingredientId: number | null, matched: boolean }]`
  - `validateDraft(obj) -> { ok: boolean, draft?, error? }`. It checks shape (title string, instructions string, ingredients array of `{ name: string, amount: string }`) and trims to the limits.

- [ ] Test: `detectFileType` recognises `%PDF-`, PNG `89 50 4E 47`, JPEG `FF D8 FF`, WebP `RIFF....WEBP`, and returns null for text bytes.
- [ ] Test: `parseRecipeText` on a "Title\nIngredients\n- 2 cloves garlic\n- salt\nInstructions\n1. Mix" sample gives title "Title", ingredients `[{ name: "garlic", amount: "2 cloves" }, { name: "salt", amount: "" }]`, and instructions containing "Mix". It also handles the headings Method, Directions and Steps.
- [ ] Test: `matchIngredients` matches "Garlic", "tomatoes" → "tomato", and "soy sauce, light" → "soy sauce", and leaves "unicorn dust" unmatched.
- [ ] Test: `validateDraft` rejects a missing ingredients array and accepts trimmed values.
- [ ] Implement. The amount regex covers a leading number or fraction (`1`, `1/2`, `1.5`, `½`) plus an optional unit from a fixed list (cup(s), tbsp, tsp, g, kg, ml, l, oz, lb, clove(s), pinch, can(s), slice(s), piece(s)).
- [ ] `npx vitest run src/lib/capture` passes, then commit "Add capture parsing, detection and ingredient matching".

### Task 2: LLM extraction with timeout, retry, fault injection

**Files:**
- Create: `api/src/lib/capture/llmExtract.js`
- Test: `api/src/lib/capture/llmExtract.test.js`

**Interfaces:**
- Consumes: `validateDraft` (Task 1).
- Produces: `extractWithLLM({ kind: "text" | "image", text?, imageDataUrl?, apiKey, model, fetchImpl, timeoutMs, fault, sleep }) -> { draft | null, attempts: [{ stage, outcome: "ok" | "timeout" | "bad_json" | "http_error", ms, status? }] }`. `stage` is `llm-text` or `llm-vision`. It never throws.

- [ ] Tests with a fake `fetchImpl` and an instant `sleep`:
  - ok on the first try → 1 attempt
  - 500 then ok → 2 attempts, outcomes `http_error`, `ok`
  - 400 → 1 attempt, no retry
  - a hanging fetch with `timeoutMs: 10` → outcome `timeout`, retried once, draft null
  - a wrong-shape JSON reply → `bad_json`
  - `fault: "bad_json"` → both attempts `bad_json`
  - the request body has `temperature: 0`, `response_format.type === "json_schema"`, and for an image an `image_url` content part
- [ ] Implement with `AbortController`; the JSON schema mirrors the draft shape.
- [ ] Tests pass, then commit.

### Task 3: Pipeline with PDF text, OCR, fallbacks and spans

**Files:**
- Create: `api/src/lib/capture/pdfText.js`, `ocr.js`, `pipeline.js`, `api/src/lib/tracing.js`
- Test: `api/src/lib/capture/pipeline.test.js`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  - `extractPdfText(buf) -> Promise<string>`, using pdfjs-dist legacy build.
  - `ocrImage(buf) -> Promise<string>`, using lazy `import("tesseract.js")` and loading lang data from `CAPTURE_TESSDATA_DIR` (default `api/evals/capture/tessdata`).
  - `runCapturePipeline(buf, { catalog, llm: { enabled, apiKey, model, timeoutMs, fault } | null, deps: { extractPdfText, ocrImage, extractWithLLM, fetchImpl, sleep } }) -> { draft, source, attempts, warnings }`
  - `withSpan(name, attrs, fn)` and `currentTraceId()` in `tracing.js`. These are no-ops when no tracer provider is registered.
- Order:
  - PDF: text → (fewer than 40 non-space characters ⇒ manual + warning "Scanned PDF has no text layer; please enter the recipe manually.") → LLM text → parser.
  - Image: LLM vision → OCR + parser → manual.
  - `llm: null` or not enabled ⇒ the attempt is recorded as `{ stage, outcome: "skipped" }`.
  - A parser result with no ingredients and no instructions counts as failed.

- [ ] Tests with injected deps:
  - PDF happy path → `llm-text`
  - PDF with LLM failed → `parser`
  - scanned PDF → `manual` with the warning
  - image with LLM failed → `ocr-parser`
  - image where OCR throws → `manual`
  - mock (`llm: null`) PDF → `parser` with a `skipped` attempt
  - the matched ingredient ids come from the catalog
- [ ] Implement, wrapping each stage in `withSpan` (`capture.extract`, `capture.detect`, `capture.pdf_text`, `capture.llm`, `capture.fallback`, `capture.match`) with the spec's attributes.
- [ ] Add dependencies `pdfjs-dist` and `tesseract.js`. Tests pass, then commit.

### Task 4: Route, auth, limits, tracing bootstrap

**Files:**
- Create: `api/src/routes/capture.js`, `api/src/tracing-init.js`
- Modify: `api/src/index.js` (mount `/api/capture`; handle multer `LIMIT_FILE_SIZE` → 413), `api/package.json` (dev script uses `--import ./src/tracing-init.js`), `api/.env.example`
- Test: `api/src/routes/capture.test.js` (supertest against an app built with injected pipeline and auth)

**Interfaces:**
- Produces: `createCaptureRouter({ runPipeline, loadCatalog, resolveLLMConfig, requireAuth, now }) -> Router`, plus a default export wired to prisma and the real pipeline. The response is the spec's JSON, including `traceId`.
- `tracing-init.js` starts NodeSDK with OTLP/HTTP only when `OTEL_EXPORTER_OTLP_ENDPOINT` is set; service name `smartchef-api`.

- [ ] Tests:
  - no auth → 401
  - no file → 400
  - an empty file → 400
  - a text file → 415
  - a 9 MB file → 413
  - a PDF → 200 with `draft`, `source`, `attempts`, `warnings`, `traceId`
  - the 21st call in a day → 429
  - `CAPTURE_LLM_ENABLED=false` → the pipeline receives `llm: null`
- [ ] Implement. `resolveLLMConfig` mirrors the existing `resolveChat` rules in `routes/assistant.js` (mock if `ASSISTANT_MODE=mock` or there's no key).
- [ ] Add `multer`, the `@opentelemetry/*` packages and `supertest` (dev). The whole API suite passes, then commit.

### Task 5: Analytics props and draft linkage

**Files:**
- Modify: `api/src/routes/analytics.js`, `client/src/lib/analytics.js`
- Test: `api/src/routes/analytics.test.js`

**Interfaces:**
- Produces: `/api/analytics/summary` → `{ live, capture: { started, extracted, saved, discarded, savedWithEdits, correctionRate, bySource } }`.
  - Server: `capture_*` events keep `props.draftId` and `source`. `capture_field_edited` marks its draft as edited, and `capture_saved` counts toward `savedWithEdits` if that draft was edited.
  - `correctionRate = savedWithEdits / saved`, or null when `saved` is 0.
- Client: `trackEvent` also sends to a same-origin `/api/analytics/event` when `VITE_API_BASE_URL` is empty but the app runs on localhost (local demo).

- [ ] Test the summary math over a scripted event sequence, implement it, run the tests, commit.

### Task 6: Client capture UI

**Files:**
- Create: `client/src/components/RecipeCapture.jsx`, `client/src/lib/captureDraft.js`
- Modify: `client/src/api.js` (add `uploadCapture(file, onProgress) -> Promise<response>` via XMLHttpRequest with credentials), `client/src/components/RecipeAssistantAsk.jsx` (render `<RecipeCapture />` when signed in, using AuthContext), `client/src/index.css`, `client/src/test/setup.js` (in-memory localStorage shim when `globalThis.localStorage` lacks `clear`, which fixes the 2 ThemeToggle tests already failing on Node 26)
- Test: `client/src/components/RecipeCapture.test.jsx`, `client/src/lib/captureDraft.test.js`

**Interfaces:**
- Consumes: the Task 4 response shape; `createRecipe` from `api.js`.
- Produces: `draftToRecipePayload(draft) -> { title, instructions, ingredients: [{ ingredientId, amount }] }`.
  - Merges duplicate `ingredientId`s, joining amounts with " + ".
  - An empty amount becomes "to taste".
  - Unmatched lines are appended to the instructions as "\n\nOther ingredients: a, b".

- [ ] `captureDraft` tests:
  - duplicates are merged
  - an empty amount → "to taste"
  - unmatched lines go to the instructions
  - with all matched, the instructions are unchanged
- [ ] Component tests (mock `uploadCapture`/`createRecipe`):
  - after upload, the card shows the title and ingredients
  - the "Found by" label maps `source`
  - editing the title fires `capture_field_edited` once
  - Save calls `createRecipe` with the merged payload and fires `capture_saved` with `editedFieldCount`
  - Discard fires `capture_discarded`
  - an upload error shows an alert
- [ ] Implement per the spec's sketch: drop zone, `accept="image/*,application/pdf"`, `capture="environment"`, progress bar, warnings list, and `draftId` via `crypto.randomUUID()`.
- [ ] Client suite passes (including ThemeToggle) and `npm run build` works, then commit.

### Task 7: Eval fixtures, scorer, runner

**Files:**
- Create: `api/evals/capture/generate-fixtures.mjs`, `fixtures/` (40 documents + `<id>.json` truth + `manifest.json`), `tessdata/eng.traineddata`, `score.js`, `score.test.js`, `run-eval.mjs`
- Modify: `api/package.json` (scripts `eval:capture`, `eval:fixtures`; devDependencies `pdfkit`, `sharp`)

**Interfaces:**
- Consumes: `runCapturePipeline` (Task 3) and the seeded recipe data (`api/prisma/seed-recipes-data.js`) for the truth set and catalog.
- Produces:
  - `scoreDocument(truth, draft) -> { titleOk, ingP, ingR, ingF1, amountAcc, instructionsOk }`
  - `aggregate(rows) -> { overall, byType: { pdf, image_clean, image_degraded }, bySource }`
  - `run-eval.mjs --mode parser|live [--gate]` writes `docs/evals/capture-<mode>-<YYYY-MM-DD>.md` and `.json`
  - `--gate` exits 1 when PDF ingredient F1 < `GATE_PDF_ING_F1` in `api/evals/capture/gate.json`

- [ ] `score.test.js`:
  - perfect draft → all 1/true
  - one missing ingredient out of 4 → recall 0.75
  - normalization ignores case, plurals and punctuation
  - instructions token-set ratio 0.8 counts as ok
- [ ] Generate the fixtures: 40 recipes (first 40 by id order in the seed data); ids 1–20 as PDF (10 per layout), 21–30 clean PNG, 31–40 degraded PNG. Commit the generated files.
- [ ] Run `npm run eval:capture -- --mode parser`. Write `gate.json` as baseline PDF ingredient F1 minus 0.05 (rounded down to 2 decimals). Commit the report and the gate.

### Task 8: CI

**Files:**
- Create: `.github/workflows/ci.yml` (push + PR; Node 20; `api`: `npm ci`, `npx prisma generate`, `npm test`, `npm run eval:capture -- --mode parser --gate`; `client`: `npm ci`, `npm test`, `npm run build`), `.github/workflows/live-eval.yml` (`workflow_dispatch`, secret `OPENAI_API_KEY`, uploads the report artifact)

- [ ] Validate both YAML files parse (`npx --yes yaml-lint` or a node yaml parse), run the same commands locally, commit.

### Task 9: Live eval, drill, docs

**Files:**
- Create: `docs/evals/capture-live-<date>.md/.json` (generated), `docs/ops/capture-runbook.md`, `docs/ops/postmortem-2026-12-capture-llm-timeout-drill.md`
- Modify: `README.md` (feature, how to run evals and Jaeger), `docs/product/assistant-guide.md`

- [ ] Run `npm run eval:capture -- --mode live` with Yang's key (requires `api/.env`; if it's missing, stop and ask Yang).
- [ ] Drill: start Jaeger, run the API with `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318` and `CAPTURE_FAULT=timeout CAPTURE_LLM_TIMEOUT_MS=2000`, then extract one PDF and one image fixture. Record the attempts, the source and the latency from the response and the traces. Write the postmortem (labelled drill) and the runbook from what was observed.
- [ ] Commit.

### Task 10: Resume update

**Files:**
- Modify: `~/IdeaProjects/gulimall/scripts/generate_resume_intuit_toronto_2027.py`. Regenerate the PDF/DOCX.

- [ ] Rewrite the SmartChef bullets using only numbers from the committed reports (live eval F1 and title accuracy, fallback behaviour seen in the drill, test count). Keep 14 bullets total, on one page.
- [ ] Render and check the page visually.
