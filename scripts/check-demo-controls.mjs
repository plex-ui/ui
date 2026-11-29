#!/usr/bin/env node
/**
 * Every setting of a docs example takes its control by the count of its options, the same on every page: up to five
 * options are a row of segments (`Segments`), six and more a menu (`DemoControlSelect`), as Storybook's controls cut
 * an enum (owner 11.11 and 29.11). Options that change with the platform or the viewport count at their most.
 *
 *   node scripts/check-demo-controls.mjs   → lists each control of the wrong kind, exits 1 if there is one
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const MAX_SEGMENTS = 5;
const files = execSync("git ls-files 'components/docs/*.tsx' 'components/docs/**/*.tsx'", { encoding: 'utf8' }).trim().split('\n');

/** The top-level items of an array literal's body: commas inside an object, a call or a string do not split it */
function items(body) {
  const out = [];
  let depth = 0;
  let quote = null;
  let current = '';
  for (const char of body) {
    if (quote) {
      if (char === quote) quote = null;
    } else if (char === "'" || char === '"' || char === '`') quote = char;
    else if ('{[('.includes(char)) depth++;
    else if ('}])'.includes(char)) depth--;
    else if (char === ',' && depth === 0) {
      if (current.trim()) out.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

/** The body of the array a constant names, its brackets matched */
function arrayOf(name, source) {
  const start = source.search(new RegExp(`const ${name}\\b[^=]*=\\s*\\[`));
  if (start < 0) return null;
  const open = source.indexOf('[', source.indexOf('=', start));
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '[') depth++;
    else if (source[i] === ']' && --depth === 0) return source.slice(open + 1, i);
  }
  return null;
}

function count(expression, source) {
  const trimmed = expression.trim();
  if (trimmed.startsWith('[')) return items(trimmed.slice(1, trimmed.lastIndexOf(']'))).length;
  let most = null;
  for (const name of new Set(trimmed.match(/\b[A-Z][A-Z0-9_]+\b/g) ?? [])) {
    const body = arrayOf(name, source);
    if (body == null) continue;
    let n = 0;
    for (const item of items(body)) {
      const spread = item.match(/^\.\.\.([A-Z][A-Z0-9_]+)$/);
      n += spread ? (count(spread[1], source) ?? 0) : 1;
    }
    most = Math.max(most ?? 0, n);
  }
  return most;
}

const wrong = [];
for (const file of files) {
  const source = readFileSync(file, 'utf8');
  const control = /<(Segments|SegmentsControl|DemoControlSelect)\s+name="([^"]+)"([^>]*?)options=\{([^}]*(?:\}[^}]*)?)\}/g;
  for (const match of source.matchAll(control)) {
    const n = count(match[4], source);
    if (n == null) continue;
    const select = match[1] === 'DemoControlSelect';
    if (select === n > MAX_SEGMENTS) continue;
    const line = source.slice(0, match.index).split('\n').length;
    wrong.push(`${file}:${line} ${match[2]}: ${n} options as ${select ? 'a menu' : 'segments'}, wants ${select ? 'Segments' : 'DemoControlSelect'}`);
  }
}
if (wrong.length) {
  console.log(wrong.join('\n'));
  process.exit(1);
}
console.log('demo controls: every setting takes its control by its count of options');
