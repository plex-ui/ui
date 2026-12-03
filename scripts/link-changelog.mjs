#!/usr/bin/env node
// Links the components the changelog names to their pages: in each bullet, the first mention of each component
// becomes a link to its page — a React Native release's to /react-native/components/<slug>, any other's to
// /components/<slug>, a bullet of another release that says it is about React Native to that page too (a name only
// React Native has, IntroHeader, always). A component is a page's title run together (Context Menu → ContextMenu) or a name its API
// section documents (### AvatarGroup on the Avatar page), with its parts (Message.Reaction → Message). Linked:
// a name in code (`Message.Reaction` → [`Message.Reaction`](…)), a run-together or dotted name in text, a page's
// title in "the <title> page", a name a bullet opens with in bold (**Reveal.**, a new component's), and a plain name
// in text unless it is an English word as well (Text, List, Card …).
// Code fences, headings, frontmatter and existing links are left alone. Run again on a linked changelog: it adds
// only what is missing. `--check` exits 1 when a link would be added. Either way a link to a component page that
// does not exist fails.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const file = join(root, 'content/docs/changelog.mdx');
const check = process.argv.includes('--check');

// Names that are English words too: linked only in code or as "the <title> page"
const ENGLISH = new Set(['Text', 'List', 'Card', 'Page', 'Progress', 'Separator', 'Indicators', 'Skeleton', 'Form', 'Table', 'Select', 'Switch', 'Reveal', 'Pager', 'Markdown']);

/** The pages of a folder: each one's title and the names its API section documents, run together, to its URL. */
function pages(dir, base) {
  const names = new Map();
  const titles = new Map();
  for (const entry of readdirSync(join(root, dir))) {
    if (!entry.endsWith('.mdx') || entry === 'index.mdx') continue;
    const slug = entry.slice(0, -4);
    const source = readFileSync(join(root, dir, entry), 'utf8');
    const title = source.match(/^title:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, '');
    if (!title) continue;
    const url = `${base}/${slug}`;
    titles.set(title, url);
    // The page's file names it too, as the changelog may (floating-label-input: Floating Label Input)
    const named = slug.split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');
    if (!titles.has(named)) titles.set(named, url);
    const own = title.replace(/[^A-Za-z0-9]/g, '');
    if (/^[A-Z]/.test(own)) names.set(own, url);
    // The API section's headings alone: the examples' (Overview, Sheet, Tokens) name no component
    const api = source.match(/^## API\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] ?? ''
    for (const [, heading] of api.matchAll(/^###\s+`?([A-Z][A-Za-z0-9]*)(?:\.[A-Za-z0-9.]+)?`?\s*$/gm)) {
      // A single word names a component only as a page's title (Toaster is the one that is not): Label, Theme, Column …
      if (!/[a-z][A-Z]/.test(heading) && heading !== 'Toaster') continue
      // A name another page has as its own title stays that page's
      if (!names.has(heading)) names.set(heading, url);
    }
  }
  // A page's own title wins over another page's API heading
  for (const [title, url] of titles) {
    const own = title.replace(/[^A-Za-z0-9]/g, '');
    if (/^[A-Z]/.test(own)) names.set(own, url);
  }
  return { names, titles, spaced: spacedOf(titles) };
}

/** The titles of more than one word, longest first, as one pattern. */
function spacedOf(titles) {
  const many = [...titles.keys()].filter((title) => / /.test(title) && /^[A-Z][A-Za-z]*( [A-Z][A-Za-z]*)+$/.test(title));
  many.sort((a, b) => b.length - a.length);
  return many.length ? new RegExp(`\\b(?:${many.join('|')})\\b`, 'g') : null;
}

/** Both sets of pages, the first's winning a name the two share. */
function over(first, second) {
  const titles = new Map([...second.titles, ...first.titles]);
  return { names: new Map([...second.names, ...first.names]), titles, spaced: spacedOf(titles) };
}

const native = pages('content/react-native/components', '/react-native/components');
const web = pages('content/components', '/components');
// A bullet about Vue alone links the Vue page where there is one
const ours = new Set(readdirSync(join(root, 'content/vue/components')).map((entry) => entry.replace(/\.mdx$/, '')));
const toVue = (url) => (ours.has(url.split('/').pop()) ? url.replace(/^\/components\//, '/vue/components/') : url);
const vue = {
  names: new Map([...web.names].map(([name, url]) => [name, toVue(url)])),
  titles: new Map([...web.titles].map(([title, url]) => [title, toVue(url)])),
  spaced: web.spaced,
};
// A bullet of another release about React Native alone links its pages, a name only the web has still the web's;
// one about React Native and the web links the web's pages, a name only React Native has (IntroHeader) its page
const nativeFirst = over(native, web);
const webFirst = over(web, native);

/** The pages a bullet links: its release's, or by what the bullet says it is about. */
function mapOf(line, release) {
  if (release === native) return native;
  const rn = /\bReact Native\b|@plexui\/react-native\b/.test(line);
  const vueToo = /\bVue\b/.test(line);
  if (rn) return vueToo ? webFirst : nativeFirst;
  return vueToo && !/\bReact\b/.test(line) ? vue : web;
}

const IDENT = /\b([A-Z][A-Za-z0-9]*)((?:\.[A-Z][A-Za-z0-9]*)*)\b/g;

/** One bullet's text, its links added: code spans, existing links and plain text each handled as they are. */
function linkBullet(line, map) {
  const done = new Set();
  // The name a bullet opens with in bold, as a new component's is (**Reveal.**, **PhoneInput (React Native).**), is
  // that component even where it is an English word too
  const lead = line.match(/^(\s*- \*\*)(`?)([A-Z][A-Za-z0-9]*)\2((?: \([A-Za-z ,]+\))?[.:]?\*\*)/);
  if (lead && map.names.has(lead[3])) {
    const name = `${lead[2]}${lead[3]}${lead[2]}`;
    line = `${lead[1]}[${name}](${map.names.get(lead[3])})${lead[4]}${line.slice(lead[0].length)}`;
  }
  // Split into existing links, code spans and text
  const parts = line.split(/(\[[^\]]*\]\([^)]*\)|`[^`]*`)/);
  return parts
    .map((part, index) => {
      if (index % 2 === 1) {
        if (part.startsWith('[')) {
          // Whatever an existing link names counts as linked
          const label = part.slice(1, part.indexOf(']'));
          for (const [, name] of label.matchAll(IDENT)) done.add(name);
          done.add(label.replace(/[^A-Za-z0-9.]/g, '').split('.')[0]);
          return part;
        }
        const inner = part.slice(1, -1);
        const named = inner.match(/^([A-Z][A-Za-z0-9]*)(?:\.[A-Z][A-Za-z0-9]*)*$/);
        if (named && map.names.has(named[1]) && !done.has(named[1])) {
          done.add(named[1]);
          return `[${part}](${map.names.get(named[1])})`;
        }
        return part;
      }
      // "the <title> page"
      let text = part.replace(/\bthe ([A-Z][A-Za-z]*(?: [A-Z][A-Za-z]*)*) page\b/g, (all, title) => {
        const url = map.titles.get(title);
        const own = title.replace(/[^A-Za-z0-9]/g, '');
        if (!url || done.has(own)) return all;
        done.add(own);
        return `the [${title}](${url}) page`;
      });
      // A title of more than one word as written (Phone Input, Bottom Sheet): the whole of it, before its last word
      // could be taken for a page of its own (Input)
      if (map.spaced) {
        text = text
          .split(/(\[[^\]]*\]\([^)]*\))/)
          .map((piece, at) =>
            at % 2 === 1
              ? piece
              : piece.replace(map.spaced, (all, offset, whole) => {
                  const own = all.replace(/[^A-Za-z0-9]/g, '');
                  if (done.has(own) || /-$/.test(whole.slice(0, offset)) || /^-\w/.test(whole.slice(offset + all.length))) return all;
                  done.add(own);
                  return `[${all}](${map.titles.get(all)})`;
                }),
          )
          .join('');
      }
      // Names in text: after the phrases above, outside the links they made
      const pieces = text.split(/(\[[^\]]*\]\([^)]*\))/);
      text = pieces
        .map((piece, at) =>
          at % 2 === 1
            ? piece
            : piece.replace(IDENT, (all, name, dotted, offset, whole) => {
                if (!map.names.has(name) || done.has(name)) return all;
                const joined = /[a-z][A-Z]/.test(name) || dotted !== '';
                if (!joined && ENGLISH.has(name)) return all;
                // Not part of a hyphened word, as Button-like
                if (/-$/.test(whole.slice(0, offset)) || /^-\w/.test(whole.slice(offset + all.length))) return all;
                done.add(name);
                return `[${all}](${map.names.get(name)})`;
              }),
        )
        .join('');
      return text;
    })
    .join('');
}

const lines = readFileSync(file, 'utf8').split('\n');
let release = web;
let fence = false;
let front = 0;
let added = 0;
const out = lines.map((line) => {
  if (line === '---' && front < 2) {
    front++;
    return line;
  }
  if (front < 2) return line;
  if (/^\s*```/.test(line)) fence = !fence;
  if (fence) return line;
  if (/^## /.test(line)) {
    release = /^## @plexui\/react-native\b/.test(line) ? native : web;
    return line;
  }
  if (!/^\s*- /.test(line)) return line;
  const linked = linkBullet(line, mapOf(line, release));
  if (linked !== line) added += (linked.match(/\]\(\//g)?.length ?? 0) - (line.match(/\]\(\//g)?.length ?? 0);
  return linked;
});

// A link to a component page that is not there
const exists = (dir) => new Set(readdirSync(join(root, dir)).filter((entry) => entry.endsWith('.mdx')).map((entry) => entry.slice(0, -4)));
const bases = [
  ['/react-native/components/', exists('content/react-native/components')],
  ['/vue/components/', exists('content/vue/components')],
  ['/components/', exists('content/components')],
];
const missing = [];
for (const [, url] of out.join('\n').matchAll(/\]\((\/[^)#\s]+)/g)) {
  const base = bases.find(([prefix]) => url.startsWith(prefix));
  if (base && !base[1].has(url.slice(base[0].length).replace(/\/$/, ''))) missing.push(url);
}
if (missing.length) {
  console.error(`changelog: links to pages that do not exist: ${[...new Set(missing)].join(', ')}`);
  process.exit(1);
}

if (check) {
  if (added > 0) {
    console.error(`changelog: ${added} component mentions are not linked to their pages; run node scripts/link-changelog.mjs`);
    process.exit(1);
  }
  console.log('changelog: every component a bullet names is linked to its page');
} else {
  writeFileSync(file, out.join('\n'));
  console.log(`changelog: ${added} links added`);
}
