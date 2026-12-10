# Capture eval — live — 2026-12-10

- Mode: **live** (model `gpt-4o-mini`)
- Fixtures: 40 synthetic documents generated from the seeded recipes (`api/evals/capture/fixtures`)
- Commit: `d87136e`

| Slice | n | Title | Ingr. P | Ingr. R | Ingr. F1 | Amounts | Instructions | p50 ms | p95 ms |
|---|---|---|---|---|---|---|---|---|---|
| PDF (text layer) | 20 | 100.0% | 0.98 | 0.98 | 0.98 | 100.0% | 100.0% | 6352 | 8129 |
| Image, clean | 10 | 100.0% | 1.00 | 1.00 | 1.00 | 100.0% | 100.0% | 9944 | 11879 |
| Image, degraded | 10 | 100.0% | 1.00 | 1.00 | 1.00 | 100.0% | 100.0% | 11188 | 11845 |
| **All** | 40 | 100.0% | 0.99 | 0.99 | 0.99 | 100.0% | 100.0% | 8029 | 11535 |

Sources: llm-text 20, llm-vision 20

Metrics: title = normalized exact match; ingredient P/R/F1 on normalized names, averaged per document;
amounts = exact (normalized) on matched names; instructions = token-set F1 ≥ 0.8; latency is the full pipeline per document.

## Documents not scored perfectly (2)

| id | type | source | title | F1 | amounts | instructions |
|---|---|---|---|---|---|---|
| 04 | pdf | llm-text | ok | 0.83 | 100.0% | ok |
| 12 | pdf | llm-text | ok | 0.86 | 100.0% | ok |

## Notes (added after the run)

- Both misses are the model dropping a descriptor: 04 "fresh basil" → "basil", 12 "ground beef" → "beef". The prompt asks for "the ingredient only", which invites this; a prompt fix should be checked with another live run.
- The fixtures are synthetic and cleanly typeset, even the "degraded" photos (mild rotation, blur, noise). Real photos (handwriting, glare, cookbook layouts) will score lower; these numbers show the pipeline works end to end, not production accuracy.
- Latency was measured with 4 requests in flight. Image p95 (11.9 s) is within the 15 s timeout but close to it.
