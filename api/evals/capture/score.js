/**
 * Per-document scoring for the capture eval, plus aggregation for the report.
 */
import { normalizeName } from "../../src/lib/capture/matcher.js";

const INSTRUCTIONS_THRESHOLD = 0.8;

const normText = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s/½⅓⅔¼¾⅛]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const normAmount = (s) => normText(s).replace(/\b(cloves?|cups?|cans?|slices?|pieces?|pinch(?:es)?)\b/g, (u) => normalizeName(u));

function tokens(s) {
  return new Set(normText(s).split(" ").filter(Boolean));
}

/** F1 of the two token sets (order-insensitive). */
export function tokenSetF1(truthText, draftText) {
  const a = tokens(truthText);
  const b = tokens(draftText);
  if (!a.size || !b.size) return 0;
  let common = 0;
  for (const t of a) if (b.has(t)) common++;
  if (!common) return 0;
  const p = common / b.size;
  const r = common / a.size;
  return (2 * p * r) / (p + r);
}

/**
 * @param {{ title: string, instructions: string, ingredients: { name: string, amount: string }[] }} truth
 * @param {{ title: string, instructions: string, ingredients: { name: string, amount: string }[] }} draft
 */
export function scoreDocument(truth, draft) {
  const truthByName = new Map(truth.ingredients.map((i) => [normalizeName(i.name), i.amount]));
  const draftByName = new Map();
  for (const i of draft.ingredients || []) {
    const key = normalizeName(i.name);
    if (key && !draftByName.has(key)) draftByName.set(key, i.amount);
  }

  let hits = 0;
  let amountHits = 0;
  for (const [name, amount] of draftByName) {
    if (!truthByName.has(name)) continue;
    hits++;
    if (normAmount(amount) === normAmount(truthByName.get(name))) amountHits++;
  }
  const ingP = draftByName.size ? hits / draftByName.size : 0;
  const ingR = truthByName.size ? hits / truthByName.size : 0;

  return {
    titleOk: normText(truth.title) === normText(draft.title) && normText(truth.title) !== "",
    ingP,
    ingR,
    ingF1: ingP + ingR ? (2 * ingP * ingR) / (ingP + ingR) : 0,
    amountAcc: hits ? amountHits / hits : 0,
    instructionsOk: tokenSetF1(truth.instructions, draft.instructions) >= INSTRUCTIONS_THRESHOLD,
  };
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function percentile(xs, p) {
  if (!xs.length) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

function summarize(rows) {
  const s = rows.map((r) => r.score);
  const ms = rows.map((r) => r.ms);
  return {
    n: rows.length,
    titleAcc: mean(s.map((x) => (x.titleOk ? 1 : 0))),
    ingP: mean(s.map((x) => x.ingP)),
    ingR: mean(s.map((x) => x.ingR)),
    ingF1: mean(s.map((x) => x.ingF1)),
    amountAcc: mean(s.map((x) => x.amountAcc)),
    instructionsAcc: mean(s.map((x) => (x.instructionsOk ? 1 : 0))),
    p50Ms: percentile(ms, 50),
    p95Ms: percentile(ms, 95),
  };
}

/** @param {{ type: string, source: string, ms: number, score: ReturnType<typeof scoreDocument> }[]} rows */
export function aggregate(rows) {
  const byType = {};
  for (const type of [...new Set(rows.map((r) => r.type))]) {
    byType[type] = summarize(rows.filter((r) => r.type === type));
  }
  const bySource = {};
  for (const r of rows) bySource[r.source] = (bySource[r.source] || 0) + 1;
  return { overall: summarize(rows), byType, bySource };
}
