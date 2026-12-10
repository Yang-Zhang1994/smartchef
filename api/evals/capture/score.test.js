import { describe, expect, it } from "vitest";
import { aggregate, scoreDocument, tokenSetF1 } from "./score.js";

const truth = {
  title: "Garlic Fried Rice",
  instructions: "Heat oil in a wok.\nFry garlic until golden.\nAdd rice and toss for two minutes.",
  ingredients: [
    { name: "garlic", amount: "2 cloves" },
    { name: "rice", amount: "1 cup" },
    { name: "soy sauce", amount: "1 tbsp" },
    { name: "eggs", amount: "2" },
  ],
};

describe("scoreDocument", () => {
  it("gives a perfect draft full marks", () => {
    expect(scoreDocument(truth, truth)).toEqual({
      titleOk: true,
      ingP: 1,
      ingR: 1,
      ingF1: 1,
      amountAcc: 1,
      instructionsOk: true,
    });
  });

  it("drops recall to 0.75 when one of four ingredients is missing", () => {
    const s = scoreDocument(truth, { ...truth, ingredients: truth.ingredients.slice(0, 3) });
    expect(s.ingR).toBe(0.75);
    expect(s.ingP).toBe(1);
    expect(s.ingF1).toBeCloseTo(6 / 7, 5);
  });

  it("ignores case, plurals and punctuation", () => {
    const s = scoreDocument(truth, {
      title: "garlic fried rice!",
      instructions: truth.instructions.toUpperCase(),
      ingredients: [
        { name: "Garlic.", amount: "2 Cloves" },
        { name: "Rice", amount: "1 cup" },
        { name: "Soy Sauce", amount: "1 tbsp." },
        { name: "egg", amount: "2" },
      ],
    });
    expect(s).toMatchObject({ titleOk: true, ingF1: 1, amountAcc: 1, instructionsOk: true });
  });

  it("scores amounts only on matched names", () => {
    const s = scoreDocument(truth, {
      ...truth,
      ingredients: [
        { name: "garlic", amount: "3 cloves" },
        { name: "rice", amount: "1 cup" },
        { name: "butter", amount: "1 tbsp" },
      ],
    });
    expect(s.amountAcc).toBe(0.5);
    expect(s.ingP).toBeCloseTo(2 / 3, 5);
  });

  it("treats an empty draft as zero, not NaN", () => {
    const s = scoreDocument(truth, { title: "", instructions: "", ingredients: [] });
    expect(s).toEqual({ titleOk: false, ingP: 0, ingR: 0, ingF1: 0, amountAcc: 0, instructionsOk: false });
  });
});

describe("tokenSetF1", () => {
  it("counts 0.8 as the threshold for correct instructions", () => {
    const a = "one two three four five six seven eight nine ten";
    const b = "one two three four five six seven eight";
    expect(tokenSetF1(a, b)).toBeCloseTo(16 / 18, 5);
    expect(scoreDocument({ ...truth, instructions: a }, { ...truth, instructions: b }).instructionsOk).toBe(true);
    expect(scoreDocument({ ...truth, instructions: a }, { ...truth, instructions: "one two three" }).instructionsOk).toBe(false);
  });
});

describe("aggregate", () => {
  it("averages per type and counts sources", () => {
    const rows = [
      { type: "pdf", source: "llm-text", ms: 100, score: { titleOk: true, ingP: 1, ingR: 1, ingF1: 1, amountAcc: 1, instructionsOk: true } },
      { type: "pdf", source: "parser", ms: 300, score: { titleOk: false, ingP: 0.5, ingR: 0.5, ingF1: 0.5, amountAcc: 0, instructionsOk: false } },
      { type: "image_clean", source: "llm-vision", ms: 200, score: { titleOk: true, ingP: 1, ingR: 0.5, ingF1: 2 / 3, amountAcc: 1, instructionsOk: true } },
    ];
    const agg = aggregate(rows);
    expect(agg.overall.n).toBe(3);
    expect(agg.byType.pdf).toMatchObject({ n: 2, titleAcc: 0.5, ingF1: 0.75, amountAcc: 0.5, instructionsAcc: 0.5 });
    expect(agg.byType.image_clean.n).toBe(1);
    expect(agg.byType.image_degraded).toBeUndefined();
    expect(agg.bySource).toEqual({ "llm-text": 1, parser: 1, "llm-vision": 1 });
    expect(agg.overall.p50Ms).toBe(200);
  });
});
