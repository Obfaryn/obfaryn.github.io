#!/usr/bin/env node
// Checks that every English Markdown page has a Japanese translation with the same technical
// content. Prose is free to differ; the following must be identical between the two files:
//
//   - front matter `id`
//   - heading levels and explicit heading IDs ({/* #id */}), in order
//   - fenced code blocks (info string and body), in order
//   - link targets (as a multiset) and <ApiReferenceLink> usages
//   - admonition types, in order
//   - table shapes (number of rows and columns), in order
//
// Usage: node scripts/check-i18n.mjs   (no dependencies)

import {readdirSync, readFileSync, existsSync} from 'node:fs';
import {join, relative} from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const LOCALE = 'ja';

/** English source directory -> translated directory. */
const PAIRS = [
  ['docs', `i18n/${LOCALE}/docusaurus-plugin-content-docs/current`],
  ['src/pages', `i18n/${LOCALE}/docusaurus-plugin-content-pages`],
];

const errors = [];

function listMarkdown(dir) {
  const abs = join(root, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs, {recursive: true})
    .map(String)
    .filter((f) => /\.mdx?$/.test(f))
    .sort();
}

function analyze(text) {
  const result = {id: null, headings: [], code: [], links: [], admonitions: [], tables: [], apiLinks: 0};
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (fm) {
    const id = /^id:\s*(.+)$/m.exec(fm[1]);
    result.id = id ? id[1].trim() : null;
    text = text.slice(fm[0].length);
  }

  const lines = text.split('\n');
  let fence = null;
  let table = null;
  for (const line of lines) {
    if (fence) {
      if (line.startsWith(fence.marker)) {
        result.code.push(fence);
        fence = null;
      } else {
        fence.body.push(line);
      }
      continue;
    }
    const open = /^(\s*)(```+)(.*)$/.exec(line);
    if (open) {
      fence = {marker: open[1] + open[2], info: open[3].trim(), body: []};
      continue;
    }

    if (/^\s*\|/.test(line)) {
      if (!/^\s*\|\s*:?-{3,}/.test(line)) {
        const cols = line.replace(/\\\|/g, '').split('|').length - 2;
        table = table ?? {rows: 0, cols};
        table.rows += 1;
      }
      continue;
    } else if (table) {
      result.tables.push(`${table.rows}x${table.cols}`);
      table = null;
    }

    const heading = /^(#{1,6})\s.*?(?:\{\/\*\s*#(\S+)\s*\*\/\})?\s*$/.exec(line);
    if (heading && heading[1].length >= 2) {
      result.headings.push(`${heading[1]} ${heading[2] ?? '(no explicit id)'}`);
    }
    const admonition = /^:::(\w+)/.exec(line);
    if (admonition) result.admonitions.push(admonition[1]);

    // Inline code may contain "](" sequences that are not links; strip it first.
    const prose = line.replace(/`[^`]*`/g, '');
    for (const m of prose.matchAll(/\]\(([^)\s]+)\)/g)) result.links.push(m[1]);
    result.apiLinks += (prose.match(/<ApiReferenceLink\b/g) ?? []).length;
  }
  if (table) result.tables.push(`${table.rows}x${table.cols}`);
  if (fence) errors.push('unterminated code fence');
  result.links.sort();
  return result;
}

function compare(file, label, en, ja) {
  const a = JSON.stringify(en);
  const b = JSON.stringify(ja);
  if (a !== b) {
    errors.push(`${file}: ${label} differ\n    en: ${a.slice(0, 400)}\n    ja: ${b.slice(0, 400)}`);
  }
}

let checked = 0;
for (const [enDir, jaDir] of PAIRS) {
  const enFiles = listMarkdown(enDir);
  const jaFiles = new Set(listMarkdown(jaDir));
  for (const file of enFiles) {
    const jaPath = join(jaDir, file);
    if (!jaFiles.has(file)) {
      errors.push(`${jaPath}: missing translation of ${join(enDir, file)}`);
      continue;
    }
    jaFiles.delete(file);
    const en = analyze(readFileSync(join(root, enDir, file), 'utf8'));
    const ja = analyze(readFileSync(join(root, jaPath), 'utf8'));
    const name = relative(root, join(root, jaPath));
    compare(name, 'front matter id', en.id, ja.id);
    compare(name, 'headings', en.headings, ja.headings);
    compare(name, 'admonitions', en.admonitions, ja.admonitions);
    compare(name, 'table shapes', en.tables, ja.tables);
    compare(name, 'link targets', en.links, ja.links);
    compare(name, '<ApiReferenceLink> count', en.apiLinks, ja.apiLinks);
    if (en.code.length !== ja.code.length) {
      errors.push(`${name}: ${en.code.length} code blocks in English, ${ja.code.length} in Japanese`);
    } else {
      en.code.forEach((block, i) => {
        if (block.info !== ja.code[i].info || block.body.join('\n') !== ja.code[i].body.join('\n')) {
          errors.push(`${name}: code block #${i + 1} (${block.info || 'no info'}) differs from English`);
        }
      });
    }
    for (const h of en.headings) {
      if (h.endsWith('(no explicit id)')) errors.push(`${enDir}/${file}: heading without explicit id: ${h}`);
    }
    checked += 1;
  }
  for (const extra of jaFiles) errors.push(`${join(jaDir, extra)}: no English source`);
}

if (errors.length) {
  console.error(`i18n check failed (${errors.length} problem(s)):\n`);
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}
console.log(`i18n check passed: ${checked} page(s) have matching English and Japanese technical content.`);
