import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Fastest Nested JSON Flattener to Dotted CSV.
// Strategy: JSON.parse (native, decodes every escape), one recursive walk
// that registers each dotted column name once in a null-prototype map and
// stores each row as flat [columnIndex, csvReadyCell, ...] pairs, then a
// single emission pass in sorted-column order. Sparse tables emit by
// comma gaps between a row's few cells; narrow tables fill a reusable
// field array and join it. Cells are CSV-escaped once, at collection time.
// main.ts is a one-line shim importing this file: Node then skips the
// module-syntax detection / type-stripping pass over the whole program.

const NEEDS_QUOTES = /[",\n\r]/;

// Quote exactly when RFC 4180 requires it here: a comma, a double quote,
// an LF or a CR. Empty strings and leading/trailing spaces stay bare.
function esc(s) {
  return NEEDS_QUOTES.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}

function convert(text) {
  const data = JSON.parse(text);
  const colIndex = Object.create(null);
  const colNames = [];
  const rows = [];
  let totalCells = 0;

  function walk(obj, prefix, row) {
    for (const k in obj) {
      const v = obj[k];
      const t = typeof v;
      if (t === 'object' && v !== null && !Array.isArray(v)) {
        walk(v, prefix ? prefix + '.' + k : k, row);
        continue;
      }
      const name = prefix ? prefix + '.' + k : k;
      let idx = colIndex[name];
      if (idx === undefined) {
        idx = colNames.length;
        colIndex[name] = idx;
        colNames.push(name);
      }
      row.push(
        idx,
        v === null ? '' : t === 'string' ? esc(v) : t === 'object' ? esc(JSON.stringify(v)) : '' + v,
      );
    }
  }

  for (let i = 0; i < data.length; i++) {
    const row = [];
    walk(data[i], '', row);
    totalCells += row.length >> 1;
    rows.push(row);
  }

  const C = colNames.length;
  const sorted = colNames.slice().sort();
  const remap = new Int32Array(C);
  for (let i = 0; i < C; i++) remap[colIndex[sorted[i]]] = i;

  const parts = [];
  const head = new Array(C);
  for (let i = 0; i < C; i++) head[i] = esc(sorted[i]);
  parts.push(head.join(','), '\n');

  const avgCells = rows.length ? totalCells / rows.length : 0;
  if (C <= 48 && C <= avgCells * 3 + 8) {
    // Narrow / dense: reusable field array, native join.
    const fields = new Array(C);
    for (let r = 0; r < rows.length; r++) {
      fields.fill('');
      const row = rows[r];
      for (let i = 0; i < row.length; i += 2) fields[remap[row[i]]] = row[i + 1];
      parts.push(fields.join(','), '\n');
    }
  } else {
    // Wide / sparse: insertion-sort each row's few pairs by sorted
    // position, then emit comma gaps instead of touching every column.
    const commas = ','.repeat(C);
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const n = row.length;
      for (let i = 2; i < n; i += 2) {
        const idx = row[i];
        const val = row[i + 1];
        const p = remap[idx];
        let j = i - 2;
        while (j >= 0 && remap[row[j]] > p) {
          row[j + 2] = row[j];
          row[j + 3] = row[j + 1];
          j -= 2;
        }
        row[j + 2] = idx;
        row[j + 3] = val;
      }
      let line = '';
      let prev = 0;
      for (let i = 0; i < n; i += 2) {
        const p = remap[row[i]];
        line += commas.slice(0, i === 0 ? p : p - prev) + row[i + 1];
        prev = p;
      }
      parts.push(line, commas.slice(0, C - 1 - prev), '\n');
    }
  }
  return parts.join('');
}

const inDir = process.env.INPUT_DIR || '/input';
const outDir = process.env.OUTPUT_DIR || '/output';
for (const name of readdirSync(inDir)) {
  if (!name.endsWith('.in')) continue;
  const text = readFileSync(inDir + '/' + name, 'utf8');
  writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', convert(text));
}
