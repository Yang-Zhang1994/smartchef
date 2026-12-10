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

/**
 * Pixel size from the image header (PNG IHDR, JPEG SOFn, WebP VP8/VP8L/VP8X), without decoding.
 * @param {Buffer} buf @returns {{ width: number, height: number } | null}
 */
export function imageDimensions(buf) {
  const mime = imageMime(buf);
  try {
    if (mime === "image/png" && buf.length >= 24 && buf.toString("ascii", 12, 16) === "IHDR") {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    if (mime === "image/jpeg") {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) return null;
        const marker = buf[i + 1];
        const len = buf.readUInt16BE(i + 2);
        const isSof = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
        if (isSof) return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
        i += 2 + len;
      }
      return null;
    }
    if (mime === "image/webp" && buf.length >= 30) {
      const chunk = buf.toString("ascii", 12, 16);
      if (chunk === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
      if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      if (chunk === "VP8L") {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
    }
  } catch {
    return null;
  }
  return null;
}
