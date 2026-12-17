'use strict';

/* Maps lines of a carrier (the joined model text, or a sidecar) back to the file they came from. */
function createSourceMap() {
  const ranges = new Map(); // origin -> ranges sorted by line

  function add(origin, { line, count, file, fileLine = 1 }) {
    const rs = ranges.get(origin) || ranges.set(origin, []).get(origin);
    rs.push({ line, count, file, fileLine });
    rs.sort((a, b) => a.line - b.line);
  }

  function find(origin, line) {
    const rs = ranges.get(origin) || [];
    let lo = 0;
    let hi = rs.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const r = rs[mid];
      if (line < r.line) hi = mid - 1;
      else if (line >= r.line + r.count) lo = mid + 1;
      else return r;
    }
    return null;
  }

  /* { file, line, endLine } in the file's own numbering, or null when no range holds line. */
  function locate(origin, line, endLine = line) {
    const r = find(origin, line);
    if (!r) return null;
    const end = Math.min(endLine, r.line + r.count - 1); // a range never spans two files
    return { file: r.file, line: r.fileLine + line - r.line, endLine: r.fileLine + end - r.line };
  }

  return { add, locate };
}

module.exports = { createSourceMap };
