import { describe, expect, it } from "vitest";
import { detectFileType, imageDimensions, imageMime } from "./detect.js";
import { parseRecipeText } from "./parser.js";
import { matchIngredients, normalizeName } from "./matcher.js";
import { validateDraft } from "./validate.js";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.from([1, 2, 3, 4]), Buffer.from("WEBPVP8 ")]);
const PDF = Buffer.from("%PDF-1.7\n%âãÏÓ\n");

describe("detectFileType", () => {
  it("classifies by magic bytes", () => {
    expect(detectFileType(PDF)).toBe("pdf");
    expect(detectFileType(PNG)).toBe("image");
    expect(detectFileType(JPEG)).toBe("image");
    expect(detectFileType(WEBP)).toBe("image");
  });

  it("returns null for text and empty buffers", () => {
    expect(detectFileType(Buffer.from("hello, this is a recipe"))).toBeNull();
    expect(detectFileType(Buffer.alloc(0))).toBeNull();
  });

  it("reports the image mime type", () => {
    expect(imageMime(PNG)).toBe("image/png");
    expect(imageMime(JPEG)).toBe("image/jpeg");
    expect(imageMime(WEBP)).toBe("image/webp");
    expect(imageMime(PDF)).toBeNull();
  });
});

describe("imageDimensions", () => {
  it("reads PNG width and height from the IHDR chunk", () => {
    const png = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
    png.writeUInt32BE(13, 8);
    png.write("IHDR", 12, "ascii");
    png.writeUInt32BE(5000, 16);
    png.writeUInt32BE(3000, 20);
    expect(imageDimensions(png)).toEqual({ width: 5000, height: 3000 });
  });

  it("reads JPEG size from the SOF0 segment", () => {
    const jpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00,
      0xff, 0xc0, 0x00, 0x11, 0x08, 0x0b, 0xb8, 0x0f, 0xa0, 0x03,
    ]);
    expect(imageDimensions(jpeg)).toEqual({ width: 4000, height: 3000 });
  });

  it("returns null when the size can't be read", () => {
    expect(imageDimensions(Buffer.from("%PDF-1.7"))).toBeNull();
    expect(imageDimensions(Buffer.from([0xff, 0xd8, 0xff]))).toBeNull();
  });
});

describe("parseRecipeText", () => {
  it("splits title, ingredient lines and instructions", () => {
    const draft = parseRecipeText(
      "Garlic Rice\n\nIngredients\n- 2 cloves garlic\n- salt\n• 1/2 cup rice\n\nInstructions\n1. Mix everything.\n2. Cook 10 minutes."
    );
    expect(draft.title).toBe("Garlic Rice");
    expect(draft.ingredients).toEqual([
      { name: "garlic", amount: "2 cloves" },
      { name: "salt", amount: "" },
      { name: "rice", amount: "1/2 cup" },
    ]);
    expect(draft.instructions).toContain("Mix everything.");
    expect(draft.instructions).toContain("Cook 10 minutes.");
  });

  it.each(["Method", "Directions", "Steps", "Preparation"])("accepts %s as the instructions heading", (h) => {
    const draft = parseRecipeText(`Soup\nIngredients\n1 tbsp butter\n${h}:\nStir.`);
    expect(draft.ingredients).toEqual([{ name: "butter", amount: "1 tbsp" }]);
    expect(draft.instructions).toBe("Stir.");
  });

  it("handles unicode fractions and decimal amounts", () => {
    const draft = parseRecipeText("X\nIngredients\n½ tsp ginger\n1.5 kg potato\nInstructions\nGo.");
    expect(draft.ingredients).toEqual([
      { name: "ginger", amount: "½ tsp" },
      { name: "potato", amount: "1.5 kg" },
    ]);
  });

  it("returns empty sections when no headings exist", () => {
    const draft = parseRecipeText("Just a title\nsome words");
    expect(draft.title).toBe("Just a title");
    expect(draft.ingredients).toEqual([]);
    expect(draft.instructions).toBe("");
  });
});

describe("matchIngredients", () => {
  const catalog = [
    { id: 1, name: "Garlic" },
    { id: 2, name: "Tomato" },
    { id: 3, name: "Soy sauce" },
    { id: 4, name: "Green peas" },
  ];

  it("normalizes case, plurals and punctuation", () => {
    expect(normalizeName("  Tomatoes, ")).toBe("tomato");
    expect(normalizeName("Garlic")).toBe("garlic");
  });

  it("links lines to catalog ids and flags unknown ones", () => {
    const out = matchIngredients(
      [
        { name: "Garlic", amount: "2 cloves" },
        { name: "tomatoes", amount: "3" },
        { name: "soy sauce, light", amount: "1 tbsp" },
        { name: "green pea", amount: "" },
        { name: "unicorn dust", amount: "1 pinch" },
      ],
      catalog
    );
    expect(out.map((l) => l.ingredientId)).toEqual([1, 2, 3, 4, null]);
    expect(out[4]).toEqual({ name: "unicorn dust", amount: "1 pinch", ingredientId: null, matched: false });
    expect(out[0].matched).toBe(true);
  });
});

describe("validateDraft", () => {
  it("rejects a draft without an ingredients array", () => {
    expect(validateDraft({ title: "x", instructions: "y" }).ok).toBe(false);
    expect(validateDraft({ title: "x", instructions: "y", ingredients: "garlic" }).ok).toBe(false);
    expect(validateDraft(null).ok).toBe(false);
  });

  it("rejects ingredient entries with the wrong shape", () => {
    expect(validateDraft({ title: "x", instructions: "y", ingredients: [{ name: 3 }] }).ok).toBe(false);
  });

  it("trims values and enforces limits", () => {
    const res = validateDraft({
      title: `  ${"t".repeat(250)} `,
      instructions: " Stir. ",
      ingredients: [{ name: " garlic ", amount: " 2 cloves " }],
    });
    expect(res.ok).toBe(true);
    expect(res.draft.title).toHaveLength(200);
    expect(res.draft.instructions).toBe("Stir.");
    expect(res.draft.ingredients).toEqual([{ name: "garlic", amount: "2 cloves" }]);
  });

  it("keeps at most 100 ingredients and drops blank names", () => {
    const many = Array.from({ length: 120 }, (_, i) => ({ name: `i${i}`, amount: "" }));
    const res = validateDraft({ title: "x", instructions: "", ingredients: [{ name: " ", amount: "1" }, ...many] });
    expect(res.draft.ingredients).toHaveLength(100);
    expect(res.draft.ingredients[0].name).toBe("i0");
  });
});
