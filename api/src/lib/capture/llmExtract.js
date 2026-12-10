/**
 * LLM extraction stage: recipe text or photo → draft JSON.
 * One timeout per attempt, one retry on 429 / 5xx / network error / invalid JSON. A timeout is not
 * retried: the 2026-12 drill showed a retry doubled the wait before the fallback ran.
 * Never throws — callers read `attempts` to decide on fallbacks.
 */
import { validateDraft } from "./validate.js";

const MAX_ATTEMPTS = 2;
const BACKOFF_MS = 500;

const SYSTEM_PROMPT = [
  "You extract one cooking recipe from the user's document.",
  "Return the dish title, every ingredient line as { name, amount }, and the instructions as plain text with one step per line.",
  "name is the ingredient only, in lowercase (e.g. \"garlic\"); amount is the quantity and unit as written (e.g. \"2 cloves\"), or \"\" if none is given.",
  "Copy what the document says. Do not invent ingredients or steps. If something is unreadable, leave it out.",
].join(" ");

const DRAFT_SCHEMA = {
  name: "recipe_draft",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["title", "ingredients", "instructions"],
    properties: {
      title: { type: "string" },
      instructions: { type: "string" },
      ingredients: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name", "amount"],
          properties: { name: { type: "string" }, amount: { type: "string" } },
        },
      },
    },
  },
};

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

function buildMessages(kind, text, imageDataUrl) {
  const user =
    kind === "image"
      ? [
          { type: "text", text: "Extract the recipe in this photo." },
          { type: "image_url", image_url: { url: imageDataUrl } },
        ]
      : `Extract the recipe from this document text:\n\n${text}`;
  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: user },
  ];
}

/** Simulated failures for the fault-injection drill; resolves like a real attempt would. */
async function injectedFault(fault, timeoutMs, sleep) {
  if (fault === "timeout") {
    await sleep(timeoutMs);
    return { outcome: "timeout" };
  }
  if (fault === "http_500") return { outcome: "http_error", status: 500 };
  return { outcome: "bad_json" };
}

async function attemptOnce({ body, apiKey, fetchImpl, timeoutMs }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return { outcome: "http_error", status: res.status };
    const data = await res.json().catch(() => null);
    if (controller.signal.aborted) return { outcome: "timeout" };
    const content = data?.choices?.[0]?.message?.content;
    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      return { outcome: "bad_json" };
    }
    const checked = validateDraft(parsed);
    if (!checked.ok) return { outcome: "bad_json" };
    // An unreadable photo or a non-recipe page comes back as an empty draft: let the fallbacks try.
    if (isEmptyDraft(checked.draft)) return { outcome: "empty" };
    return { outcome: "ok", draft: checked.draft };
  } catch (e) {
    if (controller.signal.aborted || e?.name === "AbortError") return { outcome: "timeout" };
    return { outcome: "http_error" };
  } finally {
    clearTimeout(timer);
  }
}

/** No ingredients and no instructions: nothing worth showing on the card. */
export function isEmptyDraft(draft) {
  return !draft.ingredients.length && !draft.instructions;
}

function retryable({ outcome, status }) {
  if (outcome === "bad_json") return true;
  if (outcome !== "http_error") return false;
  return status == null || status === 429 || status >= 500;
}

/**
 * @param {{
 *   kind: "text" | "image", text?: string, imageDataUrl?: string,
 *   apiKey: string, model: string, fetchImpl?: typeof fetch, timeoutMs?: number,
 *   fault?: "timeout" | "bad_json" | "http_500" | null, sleep?: (ms: number) => Promise<void>,
 *   onAttempt?: (attempt: object) => void,
 * }} opts
 */
export async function extractWithLLM({
  kind,
  text,
  imageDataUrl,
  apiKey,
  model,
  fetchImpl = fetch,
  timeoutMs = 15000,
  fault = null,
  sleep = defaultSleep,
  onAttempt,
}) {
  const stage = kind === "image" ? "llm-vision" : "llm-text";
  const body = {
    model,
    temperature: 0,
    messages: buildMessages(kind, text, imageDataUrl),
    response_format: { type: "json_schema", json_schema: DRAFT_SCHEMA },
  };

  const attempts = [];
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    if (i > 0) await sleep(BACKOFF_MS);
    const started = Date.now();
    const result = fault
      ? await injectedFault(fault, timeoutMs, sleep)
      : await attemptOnce({ body, apiKey, fetchImpl, timeoutMs });
    const attempt = { stage, outcome: result.outcome, ms: Date.now() - started };
    if (result.status != null) attempt.status = result.status;
    attempts.push(attempt);
    onAttempt?.(attempt);
    if (result.outcome === "ok") return { draft: result.draft, attempts };
    if (!retryable(result)) break;
  }
  return { draft: null, attempts };
}
