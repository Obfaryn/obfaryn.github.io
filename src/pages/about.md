---
title: About
description: About the Obfaryn project, its maintainer, license and resources.
---

# About Obfaryn

Obfaryn is an independently developed, open-source obfuscator for Kotlin/JVM and Java JARs, built on [ASM](https://asm.ow2.io/). It transforms compiled bytecode to make a JAR harder to analyze while aiming to preserve its behavior. It can be used from Gradle, from the command line or through its Kotlin/JVM API, and it can be extended with custom transformers and platform providers.

Obfuscation increases the effort needed to understand a program; it does not make reverse engineering impossible. The documentation describes what each transformation does and where its protection ends, so that you can decide what to enable.

## Maintainer {/* #maintainer */}

Obfaryn is created and maintained by [peco2282](https://github.com/peco2282).

## License {/* #license */}

Obfaryn's source code is licensed under the [Mozilla Public License 2.0](https://github.com/Obfaryn/Obfaryn/blob/main/LICENSE). If you modify and distribute an Obfaryn source file, that file must remain available under the MPL 2.0; separate files that only use Obfaryn can have their own license.

Obfaryn embeds runtime code (such as decoders, interpreters and linkage helpers) into the JARs it produces. The [Obfaryn Output and Runtime Exception](https://github.com/Obfaryn/Obfaryn/blob/main/LICENSE-EXCEPTION) permits you to ship that embedded code inside your obfuscated output under terms of your choosing, including proprietary terms, without your output becoming covered by the MPL. Distributing Obfaryn itself remains under the MPL.

## Resources {/* #resources */}

| Resource | Link |
| --- | --- |
| Source code | [github.com/Obfaryn/Obfaryn](https://github.com/Obfaryn/Obfaryn) |
| Releases and changelog | [GitHub Releases](https://github.com/Obfaryn/Obfaryn/releases) · [CHANGELOG.md](https://github.com/Obfaryn/Obfaryn/blob/main/CHANGELOG.md) |
| Maven artifacts | [Maven Central (`com.peco2282.obfaryn`)](https://central.sonatype.com/namespace/com.peco2282.obfaryn) |
| API reference (KDoc) | <ApiReferenceLink>API Reference</ApiReferenceLink> |
| Bug reports and feature requests | [GitHub Issues](https://github.com/Obfaryn/Obfaryn/issues) |
| Organization | [github.com/Obfaryn](https://github.com/Obfaryn) |

The API reference is generated with Dokka and published by the Obfaryn repository. This website links to it and does not copy or regenerate it.

## Security {/* #security */}

Please report security vulnerabilities privately, not in public issues. See the [security policy](https://github.com/Obfaryn/.github/blob/main/SECURITY.md) for how to report. Note that "obfuscation can be reversed with enough effort" is a property of obfuscation, not a vulnerability.

## About this website {/* #about-this-website */}

This website is built with [Docusaurus](https://docusaurus.io/) and hosted on GitHub Pages. Its source is at [github.com/Obfaryn/obfaryn.github.io](https://github.com/Obfaryn/obfaryn.github.io). Corrections are welcome as issues or pull requests there.
