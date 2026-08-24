import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

let faqCache;
let docChunksCache;

function loadFaq() {
  if (faqCache) return faqCache;
  const raw = fs.readFileSync(path.join(ROOT, "docs/faq.json"), "utf8");
  faqCache = JSON.parse(raw);
  return faqCache;
}

function tokenize(text) {
  return String(text)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);
}

function scoreTokens(haystack, tokens) {
  const lower = haystack.toLowerCase();
  let score = 0;
  for (const t of tokens) {
    if (lower.includes(t)) score += 1;
  }
  return score;
}

export function searchFaq(query, limit = 5) {
  const q = String(query || "").trim();
  if (!q) return [];
  const tokens = tokenize(q);
  const faq = loadFaq();
  return faq
    .map((entry) => {
      const blob = `${entry.question} ${entry.answer} ${(entry.tags || []).join(" ")}`;
      return { entry, score: scoreTokens(blob, tokens) };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((row) => row.entry);
}

function loadDocChunks() {
  if (docChunksCache) return docChunksCache;
  const dir = path.join(ROOT, "docs/product");
  const extra = [
    path.join(ROOT, "AI-WORKFLOW.md"),
    path.join(ROOT, "prompts.md"),
  ];
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => path.join(dir, f))
    : [];
  const allFiles = [...files, ...extra.filter((p) => fs.existsSync(p))];
  const chunks = [];
  for (const file of allFiles) {
    const text = fs.readFileSync(file, "utf8");
    const parts = text.split(/\n(?=## )/);
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.length < 40) continue;
      chunks.push({
        source: path.relative(ROOT, file),
        excerpt: trimmed.slice(0, 1200),
      });
    }
  }
  docChunksCache = chunks;
  return chunks;
}

export function searchProductDocs(query, limit = 5) {
  const q = String(query || "").trim();
  if (!q) return [];
  const tokens = tokenize(q);
  return loadDocChunks()
    .map((chunk) => ({ chunk, score: scoreTokens(chunk.excerpt, tokens) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((row) => row.chunk);
}
