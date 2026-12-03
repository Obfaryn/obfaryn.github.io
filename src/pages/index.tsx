import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import useBaseUrl from '@docusaurus/useBaseUrl';
import Layout from '@theme/Layout';
import CodeBlock from '@theme/CodeBlock';
import Heading from '@theme/Heading';
import Admonition from '@theme/Admonition';

import {useSiteLinks} from '@site/src/lib/siteLinks';
import styles from './index.module.css';

interface Feature {
  title: ReactNode;
  body: ReactNode;
}

const FEATURES: Feature[] = [
  {
    title: <Translate id="home.feature.literals.title">String and number literals</Translate>,
    body: (
      <Translate id="home.feature.literals.body">
        String literals are encrypted and decoded lazily at run time; numeric constants are replaced by
        equivalent expressions. Eligible constant fields can be moved into class initialization so
        that these passes reach them.
      </Translate>
    ),
  },
  {
    title: <Translate id="home.feature.renaming.title">Renaming with a mapping</Translate>,
    body: (
      <Translate id="home.feature.renaming.body">
        Classes, methods and fields are renamed, with Kotlin metadata rewritten for supported formats.
        A mapping file is written beside the output and can restore class names in stack traces.
      </Translate>
    ),
  },
  {
    title: <Translate id="home.feature.flow.title">Optional flow and call protection</Translate>,
    body: (
      <Translate id="home.feature.flow.body">
        Control-flow transformation (light block layout or keyed dispatch), invokedynamic call
        indirection and integer-expression rewriting are opt-in, policy-controlled and bounded by
        structural budgets.
      </Translate>
    ),
  },
  {
    title: <Translate id="home.feature.vm.title">Explicit method virtualization</Translate>,
    body: (
      <Translate id="home.feature.vm.body">
        Methods you select with @Virtualize are translated to an embedded interpreter. This is
        opt-in per method and has a large runtime cost, so it is meant for infrequently called code.
      </Translate>
    ),
  },
  {
    title: <Translate id="home.feature.integrity.title">Offline integrity check</Translate>,
    body: (
      <Translate id="home.feature.integrity.body">
        With an RSA key pair, the output JAR verifies a signed list of its entries at class
        initialization and throws SecurityException when files were altered, added or removed.
      </Translate>
    ),
  },
  {
    title: <Translate id="home.feature.integration.title">Gradle, CLI and API</Translate>,
    body: (
      <Translate id="home.feature.integration.body">
        Use the Gradle plugin, the command-line tool or the Kotlin/JVM API. Platform providers for
        Paper, Spring Boot, Fabric, Forge and NeoForge supply framework-specific keep rules.
      </Translate>
    ),
  },
];

const GRADLE_SNIPPET = `plugins {
  java
  id("com.peco2282.obfaryn") version "<version>"
}`;

const CLI_SNIPPET = `obfaryn input.jar
# writes input-obfuscated.jar and input-obfuscated.mapping.txt`;

function Hero(): ReactNode {
  const {apiReferenceUrl, releasesUrl} = useSiteLinks();
  return (
    <header className={styles.hero}>
      <div className="container">
        <div className={styles.heroInner}>
          <img
            className={styles.heroLogo}
            src={useBaseUrl('/img/obfaryn-logo.webp')}
            alt={translate({
              id: 'home.hero.logoAlt',
              message: 'Obfaryn — Kotlin/JVM & Java bytecode obfuscator',
            })}
            width={600}
            height={424}
          />
          <div className={styles.heroText}>
            <Heading as="h1" className={styles.heroTitle}>
              Obfaryn
            </Heading>
            <p className={styles.heroTagline}>
              <Translate id="home.hero.tagline">
                An ASM-based obfuscator for Kotlin/JVM and Java JARs.
              </Translate>
            </p>
            <div className={styles.heroButtons}>
              <Link className="button button--primary button--lg" to="/docs/getting-started">
                <Translate id="home.hero.getStarted">Get Started</Translate>
              </Link>
              <Link className="button button--secondary button--outline button--lg" href={apiReferenceUrl}>
                <Translate id="home.hero.apiReference">API Reference</Translate>
              </Link>
              <Link className="button button--secondary button--outline button--lg" href={releasesUrl}>
                <Translate id="home.hero.releases">Releases</Translate>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

export default function Home(): ReactNode {
  return (
    <Layout
      title={translate({id: 'home.meta.title', message: 'Kotlin/JVM and Java bytecode obfuscator'})}
      description={translate({
        id: 'home.meta.description',
        message:
          'Obfaryn is an ASM-based obfuscator for Kotlin/JVM and Java JARs, usable from Gradle, the command line, or the Kotlin/JVM API.',
      })}>
      <Hero />
      <main>
        <section className={styles.section}>
          <div className="container">
            <Admonition type="info" title={translate({id: 'home.scope.title', message: 'What obfuscation does and does not do'})}>
              <p>
                <Translate id="home.scope.body">
                  Obfuscation changes how code is represented; it does not create a trust boundary.
                  Transformed code, decoders and keys are still shipped inside the JAR and can be
                  analyzed with enough effort. Keep secrets and authorization decisions out of
                  distributed code, verify the transformed JAR, and enable expensive protections only
                  where they are needed.
                </Translate>
              </p>
            </Admonition>
          </div>
        </section>

        <section className={styles.section}>
          <div className="container">
            <Heading as="h2" className={styles.sectionTitle}>
              <Translate id="home.features.title">Features</Translate>
            </Heading>
            <div className={styles.featureGrid}>
              {FEATURES.map((feature, index) => (
                <article key={index} className={styles.feature}>
                  <Heading as="h3" className={styles.featureTitle}>
                    {feature.title}
                  </Heading>
                  <p className={styles.featureBody}>{feature.body}</p>
                </article>
              ))}
            </div>
            <p className={styles.featuresMore}>
              <Link to="/docs/transformers">
                <Translate id="home.features.more">See every transformation and its limits →</Translate>
              </Link>
            </p>
          </div>
        </section>

        <section className={styles.section}>
          <div className="container">
            <Heading as="h2" className={styles.sectionTitle}>
              <Translate id="home.quickstart.title">Quick start</Translate>
            </Heading>
            <div className={styles.quickstart}>
              <div>
                <Heading as="h3">
                  <Translate id="home.quickstart.gradle">Gradle</Translate>
                </Heading>
                <CodeBlock language="kotlin" title="build.gradle.kts">
                  {GRADLE_SNIPPET}
                </CodeBlock>
                <CodeBlock language="bash">./gradlew obfuscateJar</CodeBlock>
              </div>
              <div>
                <Heading as="h3">
                  <Translate id="home.quickstart.cli">Command line</Translate>
                </Heading>
                <CodeBlock language="bash">{CLI_SNIPPET}</CodeBlock>
                <p>
                  <Translate
                    id="home.quickstart.note"
                    values={{placeholder: <code>{'<version>'}</code>}}>
                    {
                      'Replace {placeholder} with the latest version published on Maven Central. The defaults enable string and number obfuscation, renaming and debug-info stripping.'
                    }
                  </Translate>
                </p>
                <Link to="/docs/installation">
                  <Translate id="home.quickstart.install">Installation guide →</Translate>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}
