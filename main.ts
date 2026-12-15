// Nested JSON to dotted-column CSV, built for least CPU time:
// one JSON.parse, a recursive walk interning column names in a
// null-prototype dictionary, then a sorted remap and one joined write.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const NEEDS_QUOTES = /[",\n\r]/;
const isArray = Array.isArray;

function field(text) {
  return NEEDS_QUOTES.test(text)
    ? '"' + text.replace(/"/g, '""') + '"'
    : text;
}

function cellText(value) {
  if (typeof value === 'string') return field(value);
  if (value === null) return '';
  if (typeof value === 'object') return field(JSON.stringify(value));
  return String(value);
}

const inputName = readdirSync('/input')[0];
const rows = JSON.parse(readFileSync('/input/' + inputName, 'utf8'));

const columnIndex = Object.create(null);
const columnNames = [];
const flatRows = [];

function walk(node, prefix, pairs) {
  for (const key of Object.keys(node)) {
    const name = prefix === '' ? key : prefix + '.' + key;
    const value = node[key];
    if (value !== null && typeof value === 'object' && !isArray(value)) {
      walk(value, name, pairs);
    } else {
      let index = columnIndex[name];
      if (index === undefined) {
        index = columnNames.length;
        columnIndex[name] = index;
        columnNames.push(name);
      }
      pairs.push(index, cellText(value));
    }
  }
}

for (const row of rows) {
  const pairs = [];
  walk(row, '', pairs);
  flatRows.push(pairs);
}

const sortedNames = columnNames.slice().sort();
const width = sortedNames.length;
const remap = new Int32Array(width);
for (let i = 0; i < width; i++) remap[columnIndex[sortedNames[i]]] = i;

const lines = [sortedNames.map(field).join(',')];
for (const pairs of flatRows) {
  const cells = pairs.length / 2;
  if (cells * 4 > width) {
    const dense = new Array(width).fill('');
    for (let i = 0; i < pairs.length; i += 2) dense[remap[pairs[i]]] = pairs[i + 1];
    lines.push(dense.join(','));
  } else if (cells === 0) {
    lines.push(width > 0 ? ','.repeat(width - 1) : '');
  } else {
    const placed = [];
    for (let i = 0; i < pairs.length; i += 2) placed.push([remap[pairs[i]], pairs[i + 1]]);
    placed.sort((a, b) => a[0] - b[0]);
    let line = '';
    let previous = 0;
    for (const [at, text] of placed) {
      if (at > previous) line += ','.repeat(at - previous);
      line += text;
      previous = at;
    }
    const trailing = width - 1 - previous;
    if (trailing > 0) line += ','.repeat(trailing);
    lines.push(line);
  }
}

writeFileSync(
  '/output/' + inputName.replace(/\.in$/, '.out'),
  lines.join('\n') + '\n',
);
