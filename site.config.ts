/**
 * Deployment-specific values, kept in one place so that a domain change touches a single file.
 *
 * Every value can be overridden with an environment variable at build time (for example from a
 * GitHub Actions repository variable), so moving to the custom domain does not require a code
 * change at all. See README.md, "Custom domain".
 */

/** Reads an environment variable, treating an empty string (an unset Actions variable) as unset. */
function env(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

/** Ensures a trailing slash so that relative suffixes such as `ja/` can be appended safely. */
function withTrailingSlash(url: string): string {
  return url.endsWith('/') ? url : `${url}/`;
}

/**
 * Public origin of this site, without a trailing slash.
 *
 * Initial deployment: https://obfaryn.github.io
 * Planned custom domain: https://obfaryn.peco2282.com
 */
export const SITE_URL: string = (env('SITE_URL') ?? 'https://obfaryn.github.io').replace(/\/+$/, '');

/**
 * Path under SITE_URL where the site is served. The organization site is served from the root on
 * both the github.io domain and the custom domain, so this stays `/`.
 */
export const BASE_URL: string = withTrailingSlash(env('BASE_URL') ?? '/');

/**
 * English API reference (Dokka), generated and published by the Obfaryn repository itself.
 * This site only links to it; it never copies or regenerates the Dokka output.
 *
 * GitHub Pages redirects `obfaryn.github.io/Obfaryn/` to the organization's custom domain once one is
 * configured, so this default keeps working after the domain change.
 */
export const API_REFERENCE_URL: string = withTrailingSlash(
  env('API_REFERENCE_URL') ?? 'https://obfaryn.github.io/Obfaryn/',
);

/** Path, relative to API_REFERENCE_URL, of each localized copy of the API reference. */
export const API_REFERENCE_LOCALE_PATHS: Readonly<Record<string, string>> = {
  en: '',
  ja: 'ja/',
};

/** Returns the API reference URL for a site locale, falling back to English. */
export function apiReferenceUrl(locale: string | undefined): string {
  return API_REFERENCE_URL + (API_REFERENCE_LOCALE_PATHS[locale ?? 'en'] ?? '');
}

export const GITHUB_ORG_URL = 'https://github.com/Obfaryn';
export const REPOSITORY_URL = 'https://github.com/Obfaryn/Obfaryn';
export const RELEASES_URL = `${REPOSITORY_URL}/releases`;
export const ISSUES_URL = `${REPOSITORY_URL}/issues`;
export const WEBSITE_REPOSITORY_URL = 'https://github.com/Obfaryn/obfaryn.github.io';
export const MAVEN_CENTRAL_URL = 'https://central.sonatype.com/namespace/com.peco2282.obfaryn';
export const MAINTAINER = {
  name: 'peco2282',
  url: 'https://github.com/peco2282',
} as const;
