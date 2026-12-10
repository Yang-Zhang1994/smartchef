# Postmortem (drill): LLM timeouts during recipe capture

**Type:** fault-injection drill, not a production incident. Run locally on 2026-12-09.
**Feature:** `POST /api/capture/extract` (photo/PDF → draft recipe)
**Author:** Yang Zhang

## Summary

We forced the LLM extraction stage to time out (`CAPTURE_FAULT=timeout`, `CAPTURE_LLM_TIMEOUT_MS=2000`) and uploaded one PDF and one photo from the eval fixtures. Both requests still returned a usable draft through the fallback chain: the PDF went to the rule-based parser and the photo to OCR + parser, with all 7 ingredients matched to the catalog. Users never saw an error.

The traces showed a latency problem, though. Each timeout was followed by a retry that also timed out, so the user waited for **two** full timeouts plus a 500 ms backoff before the fallback started (measured: 4.5 s of a 4.7 s request with a 2 s timeout). At the default 20 s timeout that works out to about **40.5 s** of spinner (computed, not measured). We stopped retrying timeouts and lowered the default timeout to 15 s.

## Setup

- API run locally with OpenTelemetry → Jaeger (`OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318`), seeded local database, signed in as the seed member.
- Fixtures: `api/evals/capture/fixtures/01.pdf` (Classic Margherita Pizza) and `25.png` (clean photo).
- Faults: `timeout` (2 s), then `http_500`. Fault injection happens before the network call, so no OpenAI requests were made.

## What the traces showed (before the fix)

PDF, trace `f285bf4fb5f48b8633b16adfdbb03253`, total 4.69 s:

| Span | Start | Duration | Notes |
|---|---|---|---|
| `capture.extract` | 10 ms | 4682 ms | `capture.source=parser` |
| `capture.pdf_text` | 10 ms | 176 ms | 299 text chars |
| `capture.llm` | 186 ms | 4502 ms | 2 attempts: timeout 2001 ms, timeout 2001 ms |
| `capture.fallback` (parser) | 4688 ms | 2 ms | ok |
| `capture.match` | 4690 ms | 1 ms | 7 matched, 0 unmatched |

Photo, trace `660a07253807644c816cf0c172c9d1ab`, total 5.25 s: `capture.llm` 4504 ms (2 × timeout), then `capture.fallback` (ocr-parser) 743 ms, ok, 7 matched.

**96% of the request time was spent waiting on two timeouts.** The fallback itself took 2 ms (parser) or 743 ms (OCR).

## Root cause

`extractWithLLM` treated a timeout like any other transient error and retried it once. That's right for 429 and 5xx, which usually clear fast. A timeout means the provider is slow right now, so the retry tends to time out too, and it doubles the time before the fallback can help.

## Fix (commit `34c8a94`)

- A timeout is no longer retried. 429, 5xx, network errors and invalid JSON still get one retry after 500 ms.
- The default `CAPTURE_LLM_TIMEOUT_MS` went from 20000 to 15000. A timed-out model call now reaches the fallback after about 15 s instead of about 40.5 s (both computed from the defaults).
- Not fixed: a slow error (a 5xx or bad JSON that arrives just before the timeout) is still retried, so the absolute worst case is about 15 + 0.5 + 15 ≈ 30.5 s. A total time budget for both attempts is a follow-up.
- Covered by unit tests: `times out a hanging request without retrying` and `defaults to a 15 s timeout`.

Also fixed after code review: a timeout while the response body was being read counted as bad JSON, which was retried and brought the double wait back. It now counts as a timeout.

## After the fix (same drill)

| Fault | File | Total | Attempts | Source |
|---|---|---|---|---|
| timeout (2 s) | 01.pdf | 2.14 s (was 4.69 s) | llm-text timeout 2002 ms → parser ok 5 ms | parser |
| timeout (2 s) | 25.png | 2.52 s (was 5.25 s) | llm-vision timeout 2001 ms → ocr-parser ok 514 ms | ocr-parser |
| http_500 | 01.pdf | 0.61 s | 2 × http_error → parser ok 4 ms | parser |
| http_500 | 25.png | 0.98 s | 2 × http_error → ocr-parser ok 477 ms | ocr-parser |

## What went well

- The fallback chain worked for both file types; no request returned an error.
- The `attempts` array in the response and the `llm.attempt` span events made the cause obvious within one trace.

## Follow-ups

- [ ] If capture ever goes live on Render: set an alert on the share of `capture.source` values that aren't `llm-*` (a jump means the model is failing).
- [ ] Consider streaming a "still reading…" message to the UI after about 5 s.
- [ ] Give the LLM stage one total time budget across both attempts, so a slow error can't double the wait either.
- [ ] Keep the drill traces: these numbers come from Jaeger on a local run and weren't exported as an artifact.
