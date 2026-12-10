# Runbook: recipe capture (`POST /api/capture/extract`)

## How it works

```
PDF   → text layer ──(< 40 chars? → manual)──→ LLM (text) ──fail──→ rule-based parser ──fail──→ manual
Photo → LLM (vision) ──fail──→ tesseract OCR + parser ──fail──→ manual
```

- Every response includes `source` (`llm-text | llm-vision | parser | ocr-parser | manual`), `attempts` (stage, outcome, ms) and `traceId`.
- LLM attempts time out after `CAPTURE_LLM_TIMEOUT_MS` (default 15000). A timeout isn't retried. 429, 5xx, network errors and invalid JSON get one retry after 500 ms. An empty draft from the model counts as a failure, so the fallbacks run.
- PDF text extraction times out after 15 s and OCR after 30 s.
- Nothing is saved until the user presses Save on the draft card.

## Settings (`api/.env`)

| Variable | Default | Use |
|---|---|---|
| `CAPTURE_ENABLED` | on in dev, **off in production** | Mounts the route at all; the client also needs `VITE_CAPTURE_ENABLED=true` in a production build |
| `ASSISTANT_MODE` | — | `mock` skips the LLM stage (parser/OCR only) |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | —, `gpt-4o-mini` | LLM stage |
| `CAPTURE_LLM_ENABLED` | `true` | **Kill switch**: `false` skips the LLM stage without touching the assistant |
| `CAPTURE_LLM_TIMEOUT_MS` | `15000` | Per-attempt timeout |
| `CAPTURE_DAILY_LIMIT` | `20` | Extractions per user per UTC day (in memory) |
| `CAPTURE_FAULT` | — | Drill only: `timeout`, `bad_json`, `http_500` (ignored when `NODE_ENV=production`) |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | — | Turns tracing on (OTLP/HTTP) |

## Tracing locally

```bash
docker run -d --rm --name smartchef-jaeger -p 16686:16686 -p 4318:4318 jaegertracing/all-in-one:1.62.0
# in api/.env: OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
cd api && npm run dev        # dev script preloads src/tracing-init.js
open http://localhost:16686  # service: smartchef-api
```

Paste a response's `traceId` into Jaeger's search. The spans are `capture.extract` → `capture.detect`, `capture.pdf_text`, `capture.llm` (events `llm.attempt` with outcome and ms), `capture.fallback`, and `capture.match`.

## Symptoms → what to check → what to do

| Symptom | Check | Action |
|---|---|---|
| Drafts slow (> 10 s) | `capture.llm` duration and `llm.attempt` outcomes | Outcome `timeout`: check status.openai.com; lower `CAPTURE_LLM_TIMEOUT_MS`, or set `CAPTURE_LLM_ENABLED=false` until it recovers |
| Most drafts say "Found by: recipe parser / text recognition" | `attempts` outcomes | `http_error` 401 → bad or expired key. 429 → quota or rate limit. `bad_json` → model or prompt change; run `npm run eval:capture -- --mode live` |
| "Daily capture limit reached" | per-user counter | Expected at 20 a day; raise `CAPTURE_DAILY_LIMIT` or restart (counts are in memory) |
| "Scanned PDF has no text layer" | `pdf.text_chars` on `capture.pdf_text` | Expected for image-only PDFs; ask the user to upload a photo instead |
| Photo fallback very slow or out of memory | `capture.fallback` (ocr-parser) duration and outcome | OCR keeps a worker resident (about 235 MB measured on one 12 MP photo). Photos over 4096×4096 skip OCR, and OCR times out after 30 s and restarts the worker. On a 512 MB host, don't enable capture without a model key, so OCR stays rare |
| 413 / 415 | — | Over 8 MB / not PDF, JPEG, PNG or WebP (checked by file bytes, not the name) |

## Checking quality after a change

```bash
cd api
npm run eval:capture -- --mode parser --gate   # offline; CI runs this (fails if PDF ingredient F1 < gate.json)
npm run eval:capture -- --mode live            # real model; a few cents; writes docs/evals/capture-live-<date>.md
```

## Drills

See [postmortem-2026-12-capture-llm-timeout-drill.md](postmortem-2026-12-capture-llm-timeout-drill.md). To repeat:
`CAPTURE_FAULT=timeout CAPTURE_LLM_TIMEOUT_MS=2000 npm run dev`, then upload `api/evals/capture/fixtures/01.pdf` and `25.png`.
