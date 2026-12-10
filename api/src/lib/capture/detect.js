/**
 * File type from magic bytes — never trust the upload's name or Content-Type.
 */

function startsWith(buf, bytes, offset = 0) {
  if (!buf || buf.length < offset + bytes.length) return false;
  return bytes.every((b, i) => buf[offset + i] === b);
}

const ascii = (s) => [...s].map((c) => c.charCodeAt(0));

/** @param {Buffer} buf @returns {"image/png" | "image/jpeg" | "image/webp" | null} */
export function imageMime(buf) {
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47])) return "image/png";
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(buf, ascii("RIFF")) && startsWith(buf, ascii("WEBP"), 8)) return "image/webp";
  return null;
}

/** @param {Buffer} buf @returns {"pdf" | "image" | null} */
export function detectFileType(buf) {
  if (startsWith(buf, ascii("%PDF-"))) return "pdf";
  if (imageMime(buf)) return "image";
  return null;
}
