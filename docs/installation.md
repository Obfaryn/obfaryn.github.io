---
id: installation
title: Installation
description: Requirements and installation of the Obfaryn Gradle plugin, command-line tool and libraries.
---

Obfaryn is distributed in two ways:

- **Maven Central** (`com.peco2282.obfaryn`): the Gradle plugin, the libraries and the platform providers.
- **GitHub Releases**: the command-line tool as `obfaryn-<version>.tar.gz` and `obfaryn-<version>.zip`.

A version number can appear on GitHub Releases and on Maven Central at different times. Check [Maven Central](https://central.sonatype.com/namespace/com.peco2282.obfaryn) for the plugin and libraries, and [GitHub Releases](https://github.com/Obfaryn/Obfaryn/releases) for the CLI. Throughout this documentation, `<version>` stands for the version you choose.

## Requirements {/* #requirements */}

| Component | Requirement |
| --- | --- |
| Gradle plugin | Java 17 or later for the Gradle build |
| Libraries and CLI | Compiled to Java 8 bytecode; Kotlin language/API version 2.1 |
| `obfaryn-runtime` | Java only, Java 8, no external dependencies |
| Building Obfaryn from source | JDK 21 |
| Obfuscated output | Depends on the input JAR and on the transformations you enable |

## Gradle plugin {/* #gradle-plugin */}

The plugin ID is `com.peco2282.obfaryn`. Add both repositories to `pluginManagement` in the consuming project's `settings.gradle.kts`:

```kotlin title="settings.gradle.kts"
pluginManagement {
  repositories {
    gradlePluginPortal()
    mavenCentral()
  }
}
```

Apply the plugin in a project that also applies the `java` plugin (directly, or through the Kotlin/JVM plugin):

```kotlin title="build.gradle.kts"
plugins {
  java
  id("com.peco2282.obfaryn") version "<version>"
}

repositories {
  mavenCentral()
}
```

The plugin registers these tasks:

| Task | Purpose |
| --- | --- |
| `obfuscateJar` | Obfuscates the output of `shadowJar` when that task exists, otherwise `jar`. |
| `obfuscateAssembly` | Obfuscates several subproject JARs in one naming universe (experimental). See [Integration](./integration.md#multi-module-builds). |
| `listObfarynExtensions` | Lists platform and transformation-package providers on `obfarynPlatform` without obfuscating. |

`obfuscateJar` runs on every invocation, because custom strategies and random generators cannot be fingerprinted reliably for up-to-date checks.

### Optional dependencies {/* #optional-dependencies */}

```kotlin title="build.gradle.kts"
dependencies {
  // Source annotations such as @KeepName, @HotPath and @Virtualize (binary retention, no runtime dependency).
  compileOnly("com.peco2282.obfaryn:obfaryn-annotations:<version>")

  // A platform provider, loaded only while obfuscating. Use the same version as the plugin.
  obfarynPlatform("com.peco2282.obfaryn:obfaryn-platform-paper:<version>")
}
```

`obfarynPlatform` is a configuration created by the plugin. Its contents are not added to the application's classpath or to the output JAR. In the Groovy DSL, write `obfarynPlatform "com.peco2282.obfaryn:obfaryn-platform-paper:<version>"`.

### Using an unreleased checkout {/* #using-an-unreleased-checkout */}

To build against a local clone of Obfaryn instead of a published version, replace the repositories above with a composite build:

```kotlin title="settings.gradle.kts"
pluginManagement { includeBuild("../Obfaryn") }
```

## Command-line tool {/* #command-line-tool */}

### Install script (Linux and macOS) {/* #install-script-linux-and-macos */}

```bash
curl -fsSL https://raw.githubusercontent.com/Obfaryn/Obfaryn/main/scripts/install.sh | bash
```

The script downloads the release tarball, installs it and links the launcher. It also installs a bash completion script on a best-effort basis. It reads these environment variables:

| Variable | Default | Meaning |
| --- | --- | --- |
| `OBFARYN_VERSION` | latest release | Version to install, without the `v` prefix (for example `1.3.0`). |
| `OBFARYN_HOME` | `~/.obfaryn` | Installation directory. |
| `OBFARYN_BIN_DIR` | `~/.local/bin` | Directory that receives the `obfaryn` symlink. |

:::caution

The script deletes `OBFARYN_HOME` before extracting the new version. Do not point it at a directory that contains anything else.

:::

Make sure `OBFARYN_BIN_DIR` is on your `PATH`.

### Install script (Windows PowerShell) {/* #install-script-windows-powershell */}

```powershell
iwr https://raw.githubusercontent.com/Obfaryn/Obfaryn/main/scripts/install.ps1 -UseBasicParsing | iex
```

The script installs to `%LOCALAPPDATA%\obfaryn` (override with `OBFARYN_HOME`), replacing an existing installation in that directory, and adds its `bin` directory to the user `PATH`. Restart the terminal afterwards. `OBFARYN_VERSION` selects a version, as on Linux and macOS.

### Manual installation {/* #manual-installation */}

1. Download `obfaryn-<version>.tar.gz` or `obfaryn-<version>.zip` from [GitHub Releases](https://github.com/Obfaryn/Obfaryn/releases).
2. Extract it anywhere.
3. Run `bin/obfaryn` (or `bin\obfaryn.bat` on Windows), or add that `bin` directory to your `PATH`.

### Building from source {/* #building-from-source */}

Building requires JDK 21:

```bash
git clone https://github.com/Obfaryn/Obfaryn.git && cd Obfaryn
./gradlew :obfaryn-cli:installDist
./obfaryn-cli/build/install/obfaryn/bin/obfaryn --help
```

On Windows, use `.\gradlew.bat :obfaryn-cli:installDist` and `obfaryn-cli\build\install\obfaryn\bin\obfaryn.bat`.

### Verify the installation {/* #verify-the-installation */}

```bash
obfaryn --version
obfaryn --help
```

### Shell completion {/* #shell-completion */}

The Linux/macOS install script installs bash completion to `${XDG_DATA_HOME:-~/.local/share}/bash-completion/completions/obfaryn`; the `bash-completion` package loads it automatically. To generate a script yourself:

```bash
obfaryn completion bash > obfaryn-completion.bash
source ./obfaryn-completion.bash
```

For Zsh, use `obfaryn completion zsh`; the generated script initializes `compinit` and `bashcompinit`. PowerShell completion is not provided. Regenerate the script after upgrading the CLI.

## Published modules {/* #published-modules */}

All modules use the group ID `com.peco2282.obfaryn`.

| Artifact | Purpose | Stability |
| --- | --- | --- |
| `obfaryn-api` | Platform and transformer interfaces for extensions | Stable surface |
| `obfaryn-annotations` | Source-level transformation policies | Stable surface |
| `obfaryn-runtime` | Optional Java 8 prelink API embedded in outputs | Stable surface |
| `obfaryn-standard` | Standard recipe, renaming, virtualization, integrity and the `Obfuscator` facade | `Obfuscator`, `ObfuscationConfig` and `ObfuscationResult` are stable |
| `obfaryn-core` | Archive engine, assembly, budgets and verification | Internal |
| `obfaryn-transformer` | Standard string, number, control-flow and metadata transformers | Internal |
| `obfaryn-gradle-plugin` | Gradle integration (plugin ID `com.peco2282.obfaryn`) | DSL is stable |
| `obfaryn-platform-kit` | Helpers for writing a `Platform` | Stable surface |
| `obfaryn-platform-paper` | Paper platform provider | Provider contract |
| `obfaryn-platform-springboot` | Spring Boot platform provider | Provider contract |
| `obfaryn-platform-mc-mod` | Fabric, Forge and NeoForge platform providers | Not listed in the stability policy |

The CLI flags, the Gradle DSL, the `obfaryn-api` extension interfaces and the annotations are covered by the project's API stability policy since 1.0.0. Anything explicitly marked experimental, or requiring the `@VirtualizeOptIn` opt-in (pattern-based virtualization), is excluded until that marking is lifted. Internal modules, human-readable CLI output, default values of tuning constants and performance characteristics are not covered.

The Kotlin/JVM API of every public type is documented in the <ApiReferenceLink>API Reference</ApiReferenceLink>.
