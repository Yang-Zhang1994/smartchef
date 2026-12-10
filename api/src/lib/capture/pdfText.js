/**
 * Text layer of a PDF via pdfjs-dist (pure JS; no native rendering).
 */

const MAX_PAGES = 5;

/** @param {Buffer} buf @returns {Promise<string>} */
export async function extractPdfText(buf) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buf),
    isEvalSupported: false,
    useSystemFonts: false,
    disableFontFace: true,
    verbosity: 0,
  }).promise;
  try {
    const pages = [];
    for (let p = 1; p <= Math.min(doc.numPages, MAX_PAGES); p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      // Rebuild lines: pdfjs marks line ends with hasEOL.
      let text = "";
      for (const item of content.items) {
        text += item.str;
        if (item.hasEOL) text += "\n";
      }
      pages.push(text);
    }
    return pages.join("\n");
  } finally {
    await doc.destroy();
  }
}
