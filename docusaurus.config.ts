import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

import {
  BASE_URL,
  GITHUB_ORG_URL,
  ISSUES_URL,
  MAINTAINER,
  MAVEN_CENTRAL_URL,
  RELEASES_URL,
  REPOSITORY_URL,
  SITE_URL,
  WEBSITE_REPOSITORY_URL,
  apiReferenceUrl,
} from './site.config';

// Docusaurus loads this file once per locale and sets this variable before doing so.
// It lets locale-specific *URLs* (not labels) differ, e.g. the Japanese API reference.
const currentLocale = process.env.DOCUSAURUS_CURRENT_LOCALE ?? 'en';
const apiReference = apiReferenceUrl(currentLocale);

const config: Config = {
  title: 'Obfaryn',
  tagline: 'An ASM-based obfuscator for Kotlin/JVM and Java JARs',
  favicon: 'img/favicon.png',

  url: SITE_URL,
  baseUrl: BASE_URL,
  trailingSlash: false,

  organizationName: 'Obfaryn',
  projectName: 'obfaryn.github.io',
  deploymentBranch: 'gh-pages',

  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  onDuplicateRoutes: 'throw',

  markdown: {
    hooks: {
      onBrokenMarkdownLinks: 'throw',
      onBrokenMarkdownImages: 'throw',
    },
  },

  // Opt into the Docusaurus v4 behavior changes early, except `fasterByDefault`, which would
  // require the optional @docusaurus/faster (Rspack/SWC) dependency.
  future: {
    v4: {
      removeLegacyPostBuildHeadAttribute: true,
      useCssCascadeLayers: true,
      siteStorageNamespacing: true,
      fasterByDefault: false,
      mdx1CompatDisabledByDefault: true,
    },
  },

  // Values needed by React pages. Read through useDocusaurusContext(); never read process.env in
  // client code.
  customFields: {
    apiReferenceUrl: apiReference,
    releasesUrl: RELEASES_URL,
    repositoryUrl: REPOSITORY_URL,
    organizationUrl: GITHUB_ORG_URL,
    mavenCentralUrl: MAVEN_CENTRAL_URL,
    issuesUrl: ISSUES_URL,
    websiteRepositoryUrl: WEBSITE_REPOSITORY_URL,
    maintainerName: MAINTAINER.name,
    maintainerUrl: MAINTAINER.url,
  },

  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'ja'],
    localeConfigs: {
      en: {label: 'English', htmlLang: 'en'},
      ja: {label: '日本語', htmlLang: 'ja'},
    },
  },

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          editUrl: ({locale, docPath}) =>
            locale === 'en'
              ? `${WEBSITE_REPOSITORY_URL}/edit/main/docs/${docPath}`
              : `${WEBSITE_REPOSITORY_URL}/edit/main/i18n/${locale}/docusaurus-plugin-content-docs/current/${docPath}`,
          showLastUpdateTime: false,
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
        sitemap: {
          changefreq: 'weekly',
          priority: 0.5,
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    image: 'img/social-card.jpg',
    metadata: [
      {name: 'author', content: MAINTAINER.name},
      {name: 'keywords', content: 'Obfaryn, obfuscator, Kotlin, Java, JVM, bytecode, ASM, Gradle'},
    ],
    colorMode: {
      defaultMode: 'light',
      respectPrefersColorScheme: true,
    },
    docs: {
      sidebar: {
        hideable: true,
      },
    },
    navbar: {
      title: 'Obfaryn',
      logo: {
        alt: 'Obfaryn logo',
        src: 'img/logo.png',
        width: 32,
        height: 32,
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'docs',
          position: 'left',
          label: 'Docs',
        },
        {
          href: apiReference,
          label: 'API Reference',
          position: 'left',
        },
        {
          href: RELEASES_URL,
          label: 'Releases',
          position: 'left',
        },
        {
          to: '/about',
          label: 'About',
          position: 'left',
        },
        {
          type: 'localeDropdown',
          position: 'right',
        },
        {
          href: REPOSITORY_URL,
          position: 'right',
          className: 'header-github-link',
          'aria-label': 'GitHub repository',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Docs',
          items: [
            {label: 'Getting Started', to: '/docs/getting-started'},
            {label: 'Installation', to: '/docs/installation'},
            {label: 'Configuration', to: '/docs/configuration'},
            {label: 'Troubleshooting', to: '/docs/troubleshooting'},
          ],
        },
        {
          title: 'Resources',
          items: [
            {label: 'API Reference', href: apiReference},
            {label: 'GitHub Releases', href: RELEASES_URL},
            {label: 'Maven Central', href: MAVEN_CENTRAL_URL},
          ],
        },
        {
          title: 'Community',
          items: [
            {label: 'GitHub', href: REPOSITORY_URL},
            {label: 'Issues', href: ISSUES_URL},
            {label: 'Organization', href: GITHUB_ORG_URL},
            {label: 'About', to: '/about'},
          ],
        },
      ],
      // A fixed year keeps the translated copyright (i18n/ja/…/footer.json) identical to this one.
      copyright: `Copyright © 2026 ${MAINTAINER.name}. Obfaryn is licensed under the Mozilla Public License 2.0. Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['java', 'groovy', 'bash', 'powershell', 'json'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
