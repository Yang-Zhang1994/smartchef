#!/usr/bin/env node
/**
 * Generate the 40 synthetic recipe documents for the capture eval from the seeded recipes.
 *   ids 01–20: PDF (odd = headed sections, even = two-column ingredient table)
 *   ids 21–30: clean PNG
 *   ids 31–40: degraded PNG (2–6° rotation, blur, noise, uneven light)
 * Output is deterministic (seeded PRNG) and committed under fixtures/. Run: npm run eval:fixtures
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import sharp from "sharp";
import { RECIPES } from "../../prisma/seed-recipes-data.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "fixtures");

function prng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const BULK = ["1 cup", "1/2 cup", "200 g", "1 lb", "2", "3", "1 can", "250 ml"];

/** Plausible amount for an ingredient (deterministic by position). */
function amountFor(name, n) {
  const k = name.toLowerCase();
  if (k.includes("garlic")) return "2 cloves";
  if (/salt|pepper|flakes|cumin|paprika|oregano|cinnamon/.test(k)) return n % 2 ? "1 tsp" : "1 pinch";
  if (/oil|sauce|vinegar|honey|butter|paste|syrup|mirin/.test(k)) return n % 2 ? "2 tbsp" : "1 tbsp";
  if (/basil|cilantro|parsley|mint|scallion|ginger/.test(k)) return n % 2 ? "1 tbsp" : "2 tbsp";
  return BULK[n % BULK.length];
}

function truthFor(recipe, index) {
  return {
    title: recipe.title,
    ingredients: recipe.ingredients.map((name, j) => ({
      name: name.toLowerCase(),
      amount: amountFor(name, index + j),
    })),
    instructions: recipe.instructions,
  };
}

function writePdf(file, truth, layout) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "LETTER", margin: 64, info: { Title: truth.title } });
    const stream = fs.createWriteStream(file);
    doc.pipe(stream);
    doc.font("Helvetica-Bold").fontSize(22).text(truth.title);
    doc.moveDown(0.8);
    doc.font("Helvetica-Bold").fontSize(14).text("Ingredients");
    doc.moveDown(0.3);
    doc.font("Helvetica").fontSize(12);
    if (layout === "headed") {
      for (const i of truth.ingredients) doc.text(`• ${i.amount} ${i.name}`);
    } else {
      const x0 = doc.page.margins.left;
      for (const i of truth.ingredients) {
        const y = doc.y;
        doc.text(i.amount, x0, y, { width: 110 });
        doc.text(i.name, x0 + 120, y, { width: 300 });
        doc.x = x0;
      }
    }
    doc.moveDown(0.8);
    doc.font("Helvetica-Bold").fontSize(14).text(layout === "headed" ? "Instructions" : "Method", doc.page.margins.left);
    doc.moveDown(0.3);
    doc.font("Helvetica").fontSize(12);
    truth.instructions.split("\n").forEach((step, k) => doc.text(`${k + 1}. ${step}`));
    doc.end();
    stream.on("finish", resolve);
    stream.on("error", reject);
  });
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function wrap(text, width) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > width) {
      lines.push(line.trim());
      line = w;
    } else line += ` ${w}`;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function cardSvg(truth, rand) {
  const W = 1100;
  const font = rand() < 0.5 ? "DejaVu Sans, Helvetica, Arial, sans-serif" : "Georgia, Times New Roman, serif";
  const rows = [];
  let y = 90;
  rows.push(`<text x="70" y="${y}" font-size="44" font-weight="bold">${esc(truth.title)}</text>`);
  y += 80;
  rows.push(`<text x="70" y="${y}" font-size="32" font-weight="bold">Ingredients</text>`);
  y += 52;
  for (const i of truth.ingredients) {
    rows.push(`<text x="90" y="${y}" font-size="28">- ${esc(`${i.amount} ${i.name}`)}</text>`);
    y += 44;
  }
  y += 34;
  rows.push(`<text x="70" y="${y}" font-size="32" font-weight="bold">Instructions</text>`);
  y += 52;
  truth.instructions.split("\n").forEach((step, k) => {
    wrap(`${k + 1}. ${step}`, 62).forEach((l) => {
      rows.push(`<text x="90" y="${y}" font-size="28">${esc(l)}</text>`);
      y += 42;
    });
  });
  const H = y + 70;
  return {
    width: W,
    height: H,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fdfbf5"/><g font-family="${font}" fill="#1d1d1d">${rows.join("")}</g></svg>`,
  };
}

async function writePng(file, truth, degraded, rand) {
  const { svg, width, height } = cardSvg(truth, rand);
  let img = sharp(Buffer.from(svg)).png();
  if (!degraded) return img.toFile(file);

  // Uneven light: a dark-to-transparent gradient over one corner.
  const light = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.28"/><stop offset="0.6" stop-color="#000" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`
  );
  // Sparse grey speckle noise.
  const noise = Buffer.alloc(width * height * 4);
  for (let p = 0; p < width * height; p++) {
    if (rand() < 0.02) {
      const v = Math.floor(rand() * 160);
      noise.set([v, v, v, 110], p * 4);
    }
  }
  const angle = (2 + rand() * 4) * (rand() < 0.5 ? -1 : 1);
  const base = await sharp(Buffer.from(svg))
    .composite([{ input: light }, { input: noise, raw: { width, height, channels: 4 } }])
    .png()
    .toBuffer();
  return sharp(base).rotate(angle, { background: "#e9e4d8" }).blur(0.9).jpeg({ quality: 70 }).toBuffer().then((b) =>
    sharp(b).png().toFile(file)
  );
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const manifest = [];
  const rand = prng(20261209);

  for (let k = 0; k < 40; k++) {
    const id = String(k + 1).padStart(2, "0");
    const truth = truthFor(RECIPES[k], k);
    let type;
    let file;
    if (k < 20) {
      type = "pdf";
      file = `${id}.pdf`;
      await writePdf(path.join(OUT, file), truth, k % 2 === 0 ? "headed" : "table");
    } else {
      type = k < 30 ? "image_clean" : "image_degraded";
      file = `${id}.png`;
      await writePng(path.join(OUT, file), truth, type === "image_degraded", rand);
    }
    fs.writeFileSync(path.join(OUT, `${id}.json`), `${JSON.stringify({ id, type, file, ...truth }, null, 2)}\n`);
    manifest.push({ id, type, file });
  }
  fs.writeFileSync(path.join(OUT, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Wrote ${manifest.length} fixtures to ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
