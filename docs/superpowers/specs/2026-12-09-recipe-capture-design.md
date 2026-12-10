# Recipe capture from photo / PDF — design

Date: 2026-12-09 · Status: draft for Yang's approval

## Why

Yang is applying to Intuit's Software Developer 1 role on the DataX team, which builds "add my tax docs" document capture inside TurboTax's AI assistant. Yang prefers to extend SmartChef rather than build a new project. This feature is the same pattern in a recipe app: a user uploads or photographs a document in the assistant, the AI extracts structured fields, and the user confirms them on a summary card. It must also produce honest, measured results for the resume: an extraction eval score, traces, click events, and a failure drill.

## Goals

1. Signed-in users can add a recipe from a **photo** (JPEG/PNG/WebP, phone camera on mobile) or a **PDF** in the Ask SmartChef card.
2. The API extracts a **draft** (title, ingredients with amounts, instructions) and returns it without saving. The user edits it on a card and saves through the existing `POST /api/recipes`.
3. **Resilience**: LLM timeout, one retry, and a fallback chain that always ends in something usable.
4. **Eval suite**: 40 synthetic recipe documents with known answers, scored per field. The offline parser eval runs in CI as a gate. The live model eval runs on demand with Yang's key.
5. **Telemetry**: OpenTelemetry spans across the capture flow, plus clickstream events for the capture funnel.
6. **Ops docs**: a runbook and a postmortem from a fault-injection drill.
7. **CI**: a GitHub Actions workflow running API tests, client tests, and the offline eval on every push/PR. There is none today.

## Non-goals

- Rendering PDF pages to images (scanned PDFs with no text layer go straight to manual entry, with a clear message).
- Schema changes. Recipes keep `title`, `instructions`, and catalog-linked ingredients.
- A new analytics dashboard UI. Funnel counts are served from the existing `/api/analytics/summary`.
- Handwriting recognition, multi-page cookbooks, multiple recipes per file.

## Anti-goals (failure even if it "works")

- Any resume or README number that wasn't produced by a committed eval run.
- Calling the fault-injection drill a real production incident. It is labelled a drill everywhere.
- Real personal data in fixtures. All fixtures are generated from the seeded recipes.
- Breaking the existing assistant, mock mode, or tests.

## Constraints

- Existing stack: Express (ESM JavaScript, not TypeScript), Prisma/PostgreSQL, React 19 + Vite, Vitest. OpenAI is called with plain `fetch` (no SDK), and the new code does the same.
- Deployed on Render free tier (512 MB RAM, Node 20). Heavy native PDF rendering is out, and OCR is loaded lazily.
- Ingredients must link to the admin-managed catalog (`Ingredient` table). Members can't create ingredients.
- Yang's uncommitted August work (tool RBAC, `list_my_recipes`) is committed as-is, as its own commit, before this work starts.
- Nothing is pushed to GitHub or deployed without Yang's explicit OK.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Vision model for everything; PDFs rendered to images | One path and the best photo accuracy, but PDF rendering needs native libraries that are painful on Render, and every PDF costs a vision call |
| **B (picked by Yang)** | Split by type: PDF text layer → LLM structured JSON; photo → vision LLM; fallback chain to parser/OCR/manual | Cheap, runs on Render, and the fallback chain is the resilience story the JD asks for |
| C | Local OCR first, then LLM on text | Cheapest, but OCR errors feed the model and it loses the vision-model work |

## Design (approach B)

### API: `POST /api/capture/extract`

- `requireAuth`. Multipart upload, one file field `file`, memory storage, **8 MB limit** (multer).
- File type from magic bytes, not the extension: PDF, JPEG, PNG, WebP. Anything else → 415.
- Response 200:
  ```json
  {
    "draft": {
      "title": "string",
      "instructions": "string",
      "ingredients": [{ "name": "garlic", "amount": "2 cloves", "ingredientId": 12, "matched": true }]
    },
    "source": "llm-text | llm-vision | parser | ocr-parser | manual",
    "attempts": [{ "stage": "llm-text", "outcome": "ok | timeout | bad_json | http_error", "ms": 1234 }],
    "warnings": ["Scanned PDF has no text layer; please enter the recipe manually."],
    "traceId": "hex"
  }
  ```
- Never 5xx because the model failed. The worst case is `source: "manual"` with an empty draft and a warning.

### Pipeline (`api/src/lib/capture/`)

1. **detect**: magic bytes → `pdf | image`.
2. **PDF**: extract the text layer (`pdf-parse` or `pdfjs-dist` legacy build, pure JS). Fewer than 40 non-space characters → scanned → `manual` with a warning.
3. **LLM stage**:
   - PDF text → Chat Completions with `response_format: json_schema` (strict).
   - Image → the same call with an `image_url` data-URL content part (vision).
   - Model: `OPENAI_MODEL` (default `gpt-4o-mini`). Temperature 0.
   - Timeout via `AbortController`, `CAPTURE_LLM_TIMEOUT_MS` (default 20000). *Changed after the drill: default 15000.*
   - Retry **once** on timeout, HTTP 429/5xx, or JSON that fails validation, with a 500 ms backoff. No retry on 4xx other than 429. *Changed after the drill: timeouts are no longer retried (see docs/ops/postmortem-2026-12-capture-llm-timeout-drill.md).*
4. **Fallbacks** when the LLM stage fails or is disabled:
   - PDF → **rule-based parser** over the text: title = first non-empty line; sections are found by headings (Ingredients / Instructions / Method / Directions / Steps); ingredient lines are split into amount + name with a quantity/unit regex.
   - Image → **OCR** (`tesseract.js`, lazy-loaded, English) → the same parser → `ocr-parser`.
   - Everything failed → `manual`.
5. **Validate** the draft with a hand-written validator (codebase style): title ≤ 200 characters, instructions ≤ 20000, at most 100 ingredients.
6. **Match** ingredient names to the catalog: lowercase, trim, strip a trailing "s"/"es", then exact match, then a catalog name contained in the line. Unmatched lines keep `ingredientId: null, matched: false`.
7. **Mock mode**: when `ASSISTANT_MODE=mock` or there's no key, skip the LLM stage (recorded in `attempts` as `skipped`). This keeps CI and offline demos deterministic.
8. **Fault injection (dev/drill only)**: `CAPTURE_FAULT=timeout|bad_json|http_500` forces that failure in the LLM stage. It is ignored when `NODE_ENV=production`.

### UI (in `RecipeAssistantAsk`, signed-in users only)

```
┌ Ask SmartChef ───────────────────────────────┐
│ [question …………………………] [Ask]                 │
│ ── or add a recipe from a photo or PDF ──     │
│ ┌ drop a file here, or [Choose file] ┐        │
│ └ (phone: opens camera)              ┘        │
│ Uploading… ▓▓▓▓▓▓░░ 72%  →  Reading recipe…   │
│ ┌ Found by: AI (text) ─────────────────────┐  │
│ │ Title  [Garlic Fried Rice          ]     │  │
│ │ Ingredients                              │  │
│ │  [2 cloves] [garlic ✓]          [x]      │  │
│ │  [1 tbsp ] [fish sauce ⚠ not in catalog] │  │
│ │ Instructions [textarea …]                │  │
│ │ [Save recipe]  [Discard]                 │  │
│ └──────────────────────────────────────────┘  │
└───────────────────────────────────────────────┘
```

- `<input type="file" accept="image/*,application/pdf" capture="environment">` plus drag-and-drop.
- Upload progress uses `XMLHttpRequest` (`upload.onprogress`), because `fetch` has no upload progress.
- Unmatched ingredients are shown with a warning. On save they're appended to the instructions as "Other ingredients: …", because members can't add catalog items (my call).
- Saving calls the existing `createRecipe`, then navigates to the new recipe.

### Telemetry

- **Traces**: `@opentelemetry/sdk-node` with HTTP + Express auto-instrumentation, started from a `tracing.js` preload.
  - Exporter: OTLP/HTTP when `OTEL_EXPORTER_OTLP_ENDPOINT` is set, otherwise tracing is off. Production is unaffected unless configured.
  - Manual spans: `capture.extract` (root), `capture.detect`, `capture.pdf_text`, `capture.llm` (attributes: model, attempt, outcome, ms), `capture.fallback` (stage), `capture.match` (matched/unmatched counts).
  - The `traceId` is returned in the response.
  - Local Jaeger: `docker run -p 16686:16686 -p 4318:4318 jaegertracing/all-in-one`, documented in the runbook.
- **Clickstream** (existing `trackEvent`):
  - `capture_started`
  - `capture_uploaded` (type, bytes)
  - `capture_extracted` (source, ms, traceId)
  - `capture_field_edited` (field, once per field per draft)
  - `capture_saved` (editedFieldCount)
  - `capture_discarded`
  - Server analytics also records event props for `capture_*` events, so `/summary` can show the funnel and the correction rate (saved drafts with ≥ 1 edit ÷ saved drafts).

### Eval suite (`api/evals/capture/`)

- **Generator** (dev-only script; fixtures committed): 40 documents from 40 seeded recipes, with ground truth in `fixtures/<id>.json`.
  - 20 PDFs (`pdfkit`), in 2 layouts: headed sections, and a two-column ingredient table.
  - 20 PNG images: SVG text → PNG via `sharp`. 10 clean; 10 degraded (2–6° rotation, slight blur, noise, uneven light).
- **Scorer**, per document:
  - title match (normalized exact)
  - ingredient-name precision / recall / F1
  - amount accuracy on matched names (normalized)
  - instructions similarity (token-set ratio ≥ 0.8 counts as correct)
  - aggregate by type (PDF / clean image / degraded image) and by `source`
- **Runner**: `npm run eval:capture -- --mode parser|live`.
  - Live needs `OPENAI_API_KEY` and costs a few cents per run.
  - Writes `docs/evals/capture-<mode>-<date>.md` (summary table plus per-document failures) and a JSON report.
- **Gate**: the CI parser eval fails if the PDF ingredient F1 drops below a threshold set from the first baseline run minus 5 points. The live eval is manual (`workflow_dispatch` with a secret) and is not a merge gate.

### Ops docs (`docs/ops/`)

- `capture-runbook.md`: symptoms → which span or attempt to look at → actions (raise the timeout, switch to mock, check OpenAI status), plus the Jaeger setup.
- `postmortem-2026-12-capture-llm-timeout-drill.md`: a fault-injection drill. Run with `CAPTURE_FAULT=timeout`; screenshots or trace excerpts; what users saw (fallback source, latency); what was changed after the drill. Clearly labelled **drill**.

### Tests (Vitest)

- Unit: detect, parser, matcher, validator, retry/timeout logic with an injected `fetchImpl` and fake timers, fallback ordering.
- Route: extract with mocked pipeline deps (auth required, 415, 413, response shape).
- Client: capture card renders the draft, edits fire `capture_field_edited`, save calls `createRecipe` with linked ingredients.

### CI (`.github/workflows/ci.yml`)

- Node 20; `api`: `npm ci && npm test && npm run eval:capture -- --mode parser --gate`; `client`: `npm ci && npm test && npm run build`.
- Render auto-deploy only waits for CI if Yang turns on "After CI checks pass" in Render. That's a dashboard step for Yang, and until it's on, "deploy gate" isn't true.

### Resume update (after the work, real numbers only)

- `generate_resume_intuit_toronto_2027.py`: the header location becomes **Toronto, ON** (via a new optional `location` on `ResumeSpec`, default "Burnaby, BC", so other resumes are unchanged). Availability line: "… | Available full-time from May 2027".
- SmartChef bullets are rewritten around capture, evals, traces, and fallbacks using the committed eval reports. The "8 contract tests … RBAC" claim stays only if it is still accurate.

## Calls made after the builder check (Claude's calls, open to correction)

- **Analytics are demo-only.** Funnel counts stay in memory (wiped on restart) and are never quoted on the resume. The server starts recording `props` for `capture_*` events. The client generates a `draftId` (random UUID) per extraction and sends it with every `capture_*` event, so the correction rate can be computed per draft. No schema change.
- **Abuse and cost guard.** `POST /api/capture/extract` is rate-limited per user (in memory, `CAPTURE_DAILY_LIMIT`, default 20/day) and has a kill switch `CAPTURE_LLM_ENABLED=false` that skips the LLM stage. Both go in the runbook.
- **OCR in CI.** The `eng` traineddata is committed under `api/evals/capture/tessdata/`, and tesseract.js loads it from there (no runtime download), so OCR results are reproducible. The parser report covers all 40 fixtures. The CI gate checks PDF ingredient F1 only; image OCR scores are reported but don't gate.
- **Scoring** compares the extracted raw name (normalized) with the ground-truth name. Catalog matching is reported separately as a match rate.
- **Duplicate catalog matches** are merged on save (amounts joined with " + "). Empty amounts become "to taste", because `POST /api/recipes` rejects duplicates and empty amounts.
- **`CAPTURE_FAULT`** only applies when the LLM stage would run (live mode). In mock mode the stage is skipped, so there's nothing to fail.
- **Prerequisite:** the August work's tests must pass when it's committed. If they don't, stop and ask Yang.

## Left to the builder

- `pdf-parse` vs `pdfjs-dist`, the exact regexes, and the prompt wording.
- Fixture fonts and layouts within the stated mix.
- Gate threshold arithmetic once the baseline exists.
