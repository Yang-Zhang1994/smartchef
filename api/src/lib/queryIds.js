export function parsePositiveIntList(param) {
  if (param === undefined || param === null || param === "") {
    return [];
  }
  const parts = Array.isArray(param) ? param : [param];
  const ids = [];
  for (const p of parts) {
    for (const piece of String(p).split(",")) {
      const n = Number.parseInt(piece.trim(), 10);
      if (Number.isInteger(n) && n > 0) ids.push(n);
    }
  }
  return [...new Set(ids)];
}
