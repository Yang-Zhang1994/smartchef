# Capture eval — parser — 2026-12-10

- Mode: **parser** (LLM skipped: PDF → rule-based parser, image → tesseract OCR + parser)
- Fixtures: 40 synthetic documents generated from the seeded recipes (`api/evals/capture/fixtures`)
- Commit: `be78a9b`

| Slice | n | Title | Ingr. P | Ingr. R | Ingr. F1 | Amounts | Instructions | p50 ms | p95 ms |
|---|---|---|---|---|---|---|---|---|---|
| PDF (text layer) | 20 | 100.0% | 1.00 | 1.00 | 1.00 | 100.0% | 100.0% | 1 | 2 |
| Image, clean | 10 | 100.0% | 0.89 | 0.89 | 0.89 | 96.9% | 100.0% | 227 | 346 |
| Image, degraded | 10 | 100.0% | 0.63 | 0.64 | 0.63 | 82.3% | 80.0% | 209 | 229 |
| **All** | 40 | 100.0% | 0.88 | 0.88 | 0.88 | 94.8% | 95.0% | 100 | 234 |

Sources: parser 20, ocr-parser 20

> The PDF fixtures use the two layouts the rule-based parser was written for, so the PDF row is a regression
> check (CI gate), not evidence the parser handles arbitrary PDFs. The image rows are tesseract OCR + parser.

Metrics: title = normalized exact match; ingredient P/R/F1 on normalized names, averaged per document;
amounts = exact (normalized) on matched names; instructions = token-set F1 ≥ 0.8; latency is the full pipeline per document.

## Documents not scored perfectly (16)

| id | type | source | title | F1 | amounts | instructions |
|---|---|---|---|---|---|---|
| 23 | image_clean | ocr-parser | ok | 0.71 | 100.0% | ok |
| 24 | image_clean | ocr-parser | ok | 0.88 | 85.7% | ok |
| 26 | image_clean | ocr-parser | ok | 0.86 | 100.0% | ok |
| 27 | image_clean | ocr-parser | ok | 0.86 | 83.3% | ok |
| 28 | image_clean | ocr-parser | ok | 0.75 | 100.0% | ok |
| 30 | image_clean | ocr-parser | ok | 0.86 | 100.0% | ok |
| 31 | image_degraded | ocr-parser | ok | 0.57 | 75.0% | ok |
| 32 | image_degraded | ocr-parser | ok | 0.86 | 100.0% | ok |
| 33 | image_degraded | ocr-parser | ok | 0.71 | 100.0% | ok |
| 34 | image_degraded | ocr-parser | ok | 0.83 | 100.0% | ok |
| 35 | image_degraded | ocr-parser | ok | 0.63 | 40.0% | ok |
| 36 | image_degraded | ocr-parser | ok | 0.75 | 83.3% | ✗ |
| 37 | image_degraded | ocr-parser | ok | 0.71 | 100.0% | ok |
| 38 | image_degraded | ocr-parser | ok | 0.57 | 50.0% | ok |
| 39 | image_degraded | ocr-parser | ok | 0.57 | 75.0% | ok |
| 40 | image_degraded | ocr-parser | ok | 0.11 | 100.0% | ✗ |
