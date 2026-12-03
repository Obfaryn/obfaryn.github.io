---
id: getting-started
title: Getting Started
description: What Obfaryn does, what it does not do, and how to obfuscate your first JAR.
---

Obfaryn is an ASM-based obfuscator for Kotlin/JVM and Java JARs. It reads a compiled JAR and writes a transformed JAR beside it, together with a mapping file that records the renames. You can run it from the Gradle plugin, from the command line, or by calling the Kotlin/JVM API.

:::warning[What obfuscation does and does not do]

Obfuscation changes how code is represented; it does not create a trust boundary. Decoders, keys and runtime helpers are shipped inside the output JAR, so a determined analyst can still recover the behavior. Keep secrets and authorization decisions out of distributed code.

Start with the default profile, test the transformed JAR, and enable expensive protections only for the methods that need them.

:::

## What the default profile does {/* #what-the-default-profile-does */}

With no configuration at all, Obfaryn uses the `standard` protection level and platform detection (`auto`). That default:

- encrypts eligible string literals and obfuscates eligible numeric constants;
- moves eligible `static final` / `const val` constant fields into class initialization so the literal passes can reach them;
- renames classes, methods and fields that are safe to rename;
- strips debug information (line numbers, source names, local variable names) and method parameter names;
- keeps Kotlin metadata and rewrites it consistently with the renames (`auto` mode).

Control flow, call indirection, integer-expression rewriting, method virtualization and integrity checks are **off** unless you enable them. See [Obfuscation Transformers](./transformers.md) for each one.

## Choose how to run it {/* #choose-how-to-run-it */}

| You want to… | Use | Start with |
| --- | --- | --- |
| Protect the JAR your Gradle build produces | Gradle plugin `com.peco2282.obfaryn` | [Gradle quick start](#gradle-quick-start) |
| Protect an existing JAR from a terminal or script | `obfaryn` CLI | [CLI quick start](#cli-quick-start) |
| Embed the engine in your own tool | `obfaryn-standard` (Kotlin/JVM API) | [Integration](./integration.md#kotlinjvm-api) |

## Gradle quick start {/* #gradle-quick-start */}

1. Make the plugin resolvable in `settings.gradle.kts`:

   ```kotlin title="settings.gradle.kts"
   pluginManagement {
     repositories {
       gradlePluginPortal()
       mavenCentral()
     }
   }
   ```

2. Apply the plugin in a Java or Kotlin/JVM project. Replace `<version>` with the latest version listed on [Maven Central](https://central.sonatype.com/namespace/com.peco2282.obfaryn).

   ```kotlin title="build.gradle.kts"
   plugins {
     java
     id("com.peco2282.obfaryn") version "<version>"
   }
   ```

3. Run the task:

   ```bash
   ./gradlew obfuscateJar
   ```

The output is `build/libs/<name>-obfuscated.jar`, with `<name>-obfuscated.mapping.txt` beside it. No `obfaryn { }` block is required for the defaults.

## CLI quick start {/* #cli-quick-start */}

1. Install the CLI from GitHub Releases (see [Installation](./installation.md#command-line-tool) for Windows and manual installs):

   ```bash
   curl -fsSL https://raw.githubusercontent.com/Obfaryn/Obfaryn/main/scripts/install.sh | bash
   ```

2. Obfuscate a JAR:

   ```bash
   obfaryn input.jar
   ```

The CLI uses the same `standard` defaults as the Gradle plugin and writes `input-obfuscated.jar` and `input-obfuscated.mapping.txt` beside the input. Use `-o` to choose another output path.

## Check the result {/* #check-the-result */}

A JAR that loads is not proof that it behaves the same. Before distributing an obfuscated JAR:

1. Run your application or its tests against the **output** JAR.
2. Add `--verify-output` (CLI) or `verifyOutput = true` (Gradle) to validate the emitted classes with ASM's `CheckClassAdapter`.
3. Supply dependency JARs (`--classpath`, or the Gradle project classpath, which the plugin adds automatically) so hierarchy and frame analysis can resolve external types.
4. Keep the mapping file and any reports private. They contain original names. Publish only the output JAR.

To translate a stack trace from the obfuscated JAR back to original names:

```bash
obfaryn deobfuscate-stacktrace --mapping input-obfuscated.mapping.txt stacktrace.txt
```

Class names and unambiguous method names can be restored. Removed line numbers cannot.

## Next steps {/* #next-steps */}

- [Installation](./installation.md): requirements, every installation method, and the published modules.
- [Configuration](./configuration.md): the Gradle DSL, CLI options and keep rules.
- [Integration](./integration.md): Paper, Spring Boot and Minecraft mod loaders, multi-module builds and the API.
- <ApiReferenceLink>API Reference</ApiReferenceLink>: KDoc for every public type, published from the Obfaryn repository.
