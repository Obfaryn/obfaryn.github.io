# obfaryn.github.io

Source of the official website and user documentation for [Obfaryn](https://github.com/Obfaryn/Obfaryn), an ASM-based obfuscator for Kotlin/JVM and Java JARs.

- Published at: https://obfaryn.github.io/ (planned custom domain: https://obfaryn.peco2282.com/)
- Languages: English (default) and Japanese (`/ja/`)
- Built with [Docusaurus](https://docusaurus.io/) 3.10 and TypeScript, deployed to GitHub Pages by GitHub Actions
- Maintainer: [peco2282](https://github.com/peco2282)

The API reference (KDoc, generated with Dokka) is built and published by the [Obfaryn repository](https://github.com/Obfaryn/Obfaryn) at https://obfaryn.github.io/Obfaryn/. This site only links to it from the navbar, the footer and the docs. It does not copy or regenerate Dokka output.

## Requirements

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | `24.22.3` (see `.node-version`) | Docusaurus 3.10 requires Node.js 20 or later. |
| pnpm | `12.19.0` | Pinned in the `packageManager` field of `package.json`. |

Use the existing [fnm](https://github.com/Schniz/fnm) setup to select Node.js. fnm reads `.node-version`:

```bash
fnm use            # or: fnm install, if 24.22.3 is not installed yet
node --version     # v24.22.3
```

If `pnpm` is not available, enable it through Corepack, which ships with Node.js and honors `packageManager`:

```bash
corepack enable pnpm
pnpm --version     # 12.19.0
```

No paid service, server or database is needed. The output is a static site.

## Setup

```bash
git clone https://github.com/Obfaryn/obfaryn.github.io.git
cd obfaryn.github.io
pnpm install --frozen-lockfile
```

`pnpm-lock.yaml` is committed. Always install with `--frozen-lockfile` unless you are deliberately changing dependencies. `pnpm-workspace.yaml` holds the build-script policy that pnpm enforces (`core-js` only prints a funding message, so its script is not run).

## Development

```bash
pnpm start         # English dev server at http://localhost:3000/
pnpm start:ja      # Japanese dev server at http://localhost:3000/ja/
```

The dev server serves one locale at a time. The language switcher only works in a production build (`pnpm build && pnpm serve`).

### Project layout

```text
docs/                         English documentation (Markdown)
src/pages/                    Top page (index.tsx) and About page (about.md)
src/components/               React components (ApiReferenceLink)
src/theme/MDXComponents.tsx   Components available in every Markdown file
src/css/custom.css            Theme colors (purple and cyan) for light and dark mode
static/img/                   Logo, favicon and social card (from the Obfaryn logo)
i18n/ja/                      Japanese translations
scripts/check-i18n.mjs        Checks that English and Japanese pages match technically
scripts/check-links.mjs       Checks the links in the generated site
site.config.ts                URLs that depend on the deployment (domain, API reference)
docusaurus.config.ts          Docusaurus configuration
sidebars.ts                   Documentation order
```

### Writing documentation

- Document only behavior that exists in the Obfaryn source code, README, tests or published artifacts. Do not describe planned or unverifiable features.
- Do not overstate protection. Obfuscation makes analysis harder; it never makes reverse engineering impossible.
- Use `<version>` instead of a specific version number in setup instructions. Maven Central and GitHub Releases are not always updated at the same time.
- Link to the API reference with `<ApiReferenceLink>API Reference</ApiReferenceLink>`, not with a hard-coded URL. It links to the API reference for the current language.
- Give every `##`/`###` heading an explicit ID, such as `## Exclusions {/* #exclusions */}`. Use the same ID in English and Japanese so that anchors work in both languages.

## Checks and build

```bash
pnpm typecheck     # TypeScript (tsc, no emit)
pnpm check:i18n    # English/Japanese technical parity
pnpm build         # Production build of both locales into build/
pnpm check:links   # Link check of the generated site (run after build)
pnpm check         # All of the above, in that order
pnpm serve         # Preview build/ at http://localhost:3000/
```

`pnpm build` already fails on broken internal links, anchors, Markdown links and images (`onBrokenLinks`, `onBrokenAnchors` and the Markdown hooks are all set to `throw`). `check:links` then checks the generated HTML offline. It verifies that every same-site `href`/`src` resolves to a file, that every page exists in both languages, and that each language links to its own API reference. External links are not fetched.

TypeScript is pinned to 5.9. `@docusaurus/tsconfig` 3.10 sets `baseUrl`, which TypeScript 7 rejects (`TS5102: Option 'baseUrl' has been removed`). Dependabot is configured not to propose TypeScript major updates for that reason; revisit this when Docusaurus supports a newer TypeScript.

## Publishing

Deployment is automatic:

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `.github/workflows/ci.yml` | Pull requests, pushes to branches other than `main` | Install, type check, i18n check, build, link check |
| `.github/workflows/deploy.yml` | Push to `main`, manual dispatch | The same checks, then deploys `build/` to GitHub Pages |

One-time repository setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**. Nothing is committed to a `gh-pages` branch.

To deploy manually, open **Actions → Deploy to GitHub Pages → Run workflow**.

### Custom domain

Everything that depends on the domain is in `site.config.ts`, and every value can be overridden at build time:

| Variable | Default | Purpose |
| --- | --- | --- |
| `SITE_URL` | `https://obfaryn.github.io` | Origin used for canonical URLs, `hreflang` links and the sitemap |
| `BASE_URL` | `/` | Path the site is served from |
| `API_REFERENCE_URL` | `https://obfaryn.github.io/Obfaryn/` | English API reference; Japanese is `<API_REFERENCE_URL>ja/` |

To move to `https://obfaryn.peco2282.com/`:

1. At the DNS provider, add a `CNAME` record for `obfaryn.peco2282.com` that points to `obfaryn.github.io`.
2. In this repository, go to **Settings → Pages → Custom domain**, enter `obfaryn.peco2282.com`, and enable **Enforce HTTPS** once the certificate is issued. (Optionally verify the domain for the organization first, under **Organization settings → Pages**.)
3. Under **Settings → Secrets and variables → Actions → Variables**, add the repository variable `SITE_URL` = `https://obfaryn.peco2282.com`.
4. Re-run **Deploy to GitHub Pages**.

No source change is required. `BASE_URL` stays `/`. With Actions-based deployment, the custom domain is stored in the repository settings, so no `CNAME` file is needed. GitHub Pages redirects `obfaryn.github.io/...` to the custom domain. Project sites of the organization, including the API reference at `/Obfaryn/`, are served under the custom domain as well, so the default `API_REFERENCE_URL` keeps working. Set `API_REFERENCE_URL` only if the API reference moves elsewhere.

To check a custom-domain build locally:

```bash
SITE_URL=https://obfaryn.peco2282.com pnpm build && pnpm check:links
```

## Translations

English is the source language. Japanese files live under `i18n/ja/`:

| English source | Japanese translation |
| --- | --- |
| `docs/<page>.md` | `i18n/ja/docusaurus-plugin-content-docs/current/<page>.md` |
| `src/pages/about.md` | `i18n/ja/docusaurus-plugin-content-pages/about.md` |
| `<Translate>` strings in `src/pages/index.tsx` | `i18n/ja/code.json` |
| Navbar and footer labels in `docusaurus.config.ts` | `i18n/ja/docusaurus-theme-classic/navbar.json`, `footer.json` |
| Sidebar and version labels | `i18n/ja/docusaurus-plugin-content-docs/current.json` |

To update a translation:

1. Change the English source.
2. Apply the same change to the Japanese file. Code blocks must stay **byte-for-byte identical**; explain code comments in the surrounding Japanese text instead of editing them. Keep the heading IDs, link targets, admonitions and table shapes the same.
3. If you added or changed UI strings (`<Translate>`, navbar or footer labels), regenerate the JSON files and translate the new entries:

   ```bash
   pnpm write-translations   # adds new keys; existing translations are kept
   ```

4. Run `pnpm check:i18n`, then check both languages with `pnpm build && pnpm serve`.

`pnpm check:i18n` fails when a page has no translation or when the technical content differs. It compares front matter IDs, heading IDs, code blocks, link targets, `<ApiReferenceLink>` usage, admonitions and table shapes. Prose is not compared, so review the Japanese text itself in the pull request.

## Assets

The images in `static/img/` are derived from the existing Obfaryn logo:

| File | Source |
| --- | --- |
| `logo.png` (192×192, navbar), `favicon.png` (48×48) | The square Obfaryn mark (1254×1254 original) |
| `obfaryn-logo.webp` (top page), `social-card.jpg` (1200×630, link previews) | `docs/assets/obfaryn-logo.png` in the Obfaryn repository |

To update them, replace the files with images of the same names and sizes.
