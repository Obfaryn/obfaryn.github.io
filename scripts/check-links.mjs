#!/usr/bin/env node
// Post-build link check over the generated site in ./build (run `pnpm build` first).
//
// Docusaurus already fails the build on broken internal links and anchors between pages
// (onBrokenLinks / onBrokenAnchors = 'throw'). This script additionally checks the final HTML:
//
//   - every same-site href/src (pages, assets, sitemap, alternate-language links) resolves to a file
//   - every English page has a Japanese counterpart under /ja/ and vice versa
//   - each locale links to its own API reference (English root, Japanese /ja/)
//
// External links are not fetched, so the check is deterministic and works offline.
// Usage: node scripts/check-links.mjs [buildDir]   (no dependencies)

import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative, sep} from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const buildDir = join(root, process.argv[2] ?? 'build');
const JA = 'ja';

if (!existsSync(buildDir)) {
  console.error(`Build directory not found: ${buildDir}. Run "pnpm build" first.`);
  process.exit(1);
}

// Site origin and base URL come from the generated pages themselves, so the check follows
// whatever SITE_URL/BASE_URL the build used.
const indexHtml = readFileSync(join(buildDir, 'index.html'), 'utf8');
const canonical = /<link[^>]+rel="canonical"[^>]+href="([^"]+)"/.exec(indexHtml)?.[1];
if (!canonical) {
  console.error('Could not determine the site URL from build/index.html (no canonical link).');
  process.exit(1);
}
const siteUrl = new URL(canonical);
const basePath = siteUrl.pathname.endsWith('/') ? siteUrl.pathname : `${siteUrl.pathname}/`;

const htmlFiles = readdirSync(buildDir, {recursive: true})
  .map(String)
  .filter((f) => f.endsWith('.html'));

// Same-origin paths served by *other* GitHub Pages projects of the organization, not by this
// build. /Obfaryn/ is the Dokka API reference published by the Obfaryn repository.
const OTHER_PAGES_PROJECTS = ['/Obfaryn/'];
const isOtherPagesProject = (url) => OTHER_PAGES_PROJECTS.some((prefix) => url.pathname.startsWith(prefix));

const errors = [];
let checkedLinks = 0;

/** Resolves a site path ("/docs/x", "/img/a.png") to a file in the build, as GitHub Pages would. */
function resolvesToFile(sitePath) {
  if (!sitePath.startsWith(basePath)) return false;
  let rel = decodeURIComponent(sitePath.slice(basePath.length));
  const candidates = rel === '' || rel.endsWith('/')
    ? [join(rel, 'index.html')]
    : [rel, `${rel}.html`, join(rel, 'index.html')];
  return candidates.some((c) => {
    const p = join(buildDir, c);
    return existsSync(p) && statSync(p).isFile();
  });
}

for (const file of htmlFiles) {
  const html = readFileSync(join(buildDir, file), 'utf8');
  for (const match of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const raw = match[1].replaceAll('&amp;', '&');
    if (/^(mailto:|tel:|data:|javascript:|#)/.test(raw)) continue;
    let url;
    try {
      url = new URL(raw, new URL(`/${file.split(sep).join('/')}`, siteUrl));
    } catch {
      errors.push(`${file}: unparsable URL ${raw}`);
      continue;
    }
    if (url.origin !== siteUrl.origin || isOtherPagesProject(url)) continue; // external: not fetched
    checkedLinks += 1;
    if (!resolvesToFile(url.pathname)) errors.push(`${file}: broken link ${raw}`);
  }
}

// Locale parity: every page exists in both languages (404 and search pages included).
const pages = (prefix) =>
  new Set(
    htmlFiles
      .filter((f) => (prefix ? f.startsWith(`${prefix}${sep}`) : !f.startsWith(`${JA}${sep}`)))
      .map((f) => (prefix ? f.slice(prefix.length + 1) : f)),
  );
const enPages = pages('');
const jaPages = pages(JA);
for (const p of enPages) if (!jaPages.has(p)) errors.push(`missing Japanese page for /${p}`);
for (const p of jaPages) if (!enPages.has(p)) errors.push(`Japanese page /${JA}/${p} has no English counterpart`);

// API reference: each locale must link to its own copy of the Dokka site.
const apiLinks = (file) =>
  [...readFileSync(join(buildDir, file), 'utf8').matchAll(/href="(https?:\/\/[^"]+)"/g)]
    .map((m) => new URL(m[1].replaceAll('&amp;', '&')))
    .filter((u) => u.hostname !== 'github.com' && isOtherPagesProject(u))
    .map((u) => u.href);
const enApi = apiLinks('index.html');
const jaApi = apiLinks(join(JA, 'index.html'));
if (enApi.length === 0 || enApi.some((u) => u.endsWith(`/${JA}/`))) {
  errors.push(`English pages must link to the English API reference, found: ${enApi.join(', ') || 'none'}`);
}
if (jaApi.length === 0 || jaApi.some((u) => !u.endsWith(`/${JA}/`))) {
  errors.push(`Japanese pages must link to the Japanese API reference, found: ${jaApi.join(', ') || 'none'}`);
}

if (errors.length) {
  console.error(`Link check failed (${errors.length} problem(s)):\n`);
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}
console.log(
  `Link check passed: ${checkedLinks} internal links in ${htmlFiles.length} HTML files ` +
    `(${enPages.size} English and ${jaPages.size} Japanese pages) under ${relative(root, buildDir) || '.'}.`,
);
