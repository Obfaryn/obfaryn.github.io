---
id: troubleshooting
title: Troubleshooting
description: Common errors and warnings, what causes them and how to resolve them.
---

Obfaryn validates its configuration and inputs before writing output, so most problems surface as an error message that names the cause. On the CLI, add `--stacktrace` to print the full cause chain instead of the one-line error.

## Configuration errors {/* #configuration-errors */}

### "Strong protection, call indirection and integer arithmetic require an application package or a platform/manifest entrypoint" {/* #missing-application-packages */}

These features only transform your own code, so Obfaryn must know where it is. Add an application package:

```kotlin
obfaryn {
  applicationPackages = listOf("com.example.myapp")
}
```

or `--application-package com.example.myapp` on the CLI. Alternatively, select a platform whose provider reports entrypoints, or declare an entrypoint in the JAR manifest.

### "targetPackage is only used with flattenPackages = true" {/* #target-package-without-flattening */}

`targetPackage` / `--target-package` has an effect only when package flattening is enabled. Add `flattenPackages = true` (`--flatten-packages`) or remove the target package.

### "prelinkCalls requires callIndirection" {/* #prelink-requires-call-indirection */}

Enable call indirection (`calls { enabled = true }` or `--call-indirection`) together with `prelink`.

### "Both integrityPrivateKey and integrityPublicKey are required" {/* #integrity-keys-required */}

Integrity protection needs both keys. See [Integrity protection](./transformers.md#integrity-protection) for the accepted key formats.

### "Input JAR, output JAR and mapping must use different paths" and other path collisions {/* #path-collisions */}

The input, output, mapping and report paths must all be different files. Obfaryn also rejects paths that are hard or symbolic links to one another, before anything is written. Choose a different output or mapping location.

### Unknown preset {/* #unknown-preset */}

`--preset NAME` looks for `NAME.args` in `--preset-dir` directories, then `.obfaryn/presets/`, then `~/.obfaryn/presets/`. Run `obfaryn list-presets` to see what is found. Names may contain only letters, digits, `-`, `_` and `.`.

## Classpath and frame errors {/* #classpath-and-frame-errors */}

### "Cannot resolve class hierarchy for … ; add its dependency with --classpath" {/* #cannot-resolve-class-hierarchy */}

Obfaryn needs the classes your JAR refers to for hierarchy analysis and frame recomputation, and it fails instead of guessing. Add the missing dependency JAR or directory with `--classpath` (repeatable). In Gradle, the plugin already adds `runtimeClasspath` and `compileClasspath`; add anything else with `classpath = listOf(…)`.

Frame recomputation is forced by control flow and virtualization, so these errors often appear after enabling `protection = "strong"` or `@Virtualize`.

### Output verification fails {/* #output-verification-fails */}

`verifyOutput` / `--verify-output` checks emitted classes with ASM. A failure has one of two kinds of cause: a type that cannot be resolved because a dependency is missing from the classpath, or invalid bytecode emitted by a pass. Add the missing dependency for the first. For the second, if you use custom transformers or packages, disable them to find the responsible pass, and use the per-method transformation report together with `obfaryn diagnose` to see what changed.

## Kotlin {/* #kotlin */}

### "Cannot safely rewrite Kotlin metadata in …" {/* #kotlin-metadata-rewrite */}

The JAR contains Kotlin metadata that cannot be rewritten safely, and Obfaryn rejects it instead of producing inconsistent metadata. Supported formats follow `kotlin-metadata-jvm` `readStrict` for metadata versions 1.1 onward; unknown formats and opaque compiler-plugin payloads are rejected. Check which compiler or compiler plugin produced the named class. If the problem persists, open an issue with the class name and the Kotlin version used.

### Kotlin reflection or serialization breaks {/* #kotlin-reflection-or-serialization-breaks */}

Keep `kotlinMetadataMode` at `auto` or `preserve`; `strip` can break Kotlin reflection and `kotlinx.serialization`. `kotlin-reflect` code that looks up a renamed class by its original declared name needs a keep rule.

## Runtime problems in the obfuscated JAR {/* #runtime-problems-in-the-obfuscated-jar */}

### `ClassNotFoundException`, `NoSuchMethodException` or `NoSuchFieldException` {/* #missing-class-or-member */}

Something refers to a name that was renamed: reflection with a computed string, a configuration file, a framework that loads classes by name, or another JAR that was obfuscated separately.

1. Look at the warnings printed during obfuscation. Reflective calls whose target cannot be resolved statically are reported there.
2. Add keep rules (`keep` / `--keep`) or `@KeepName` for those declarations.
3. Use the platform provider for your framework so its conventions are kept automatically.
4. For separately obfuscated artifacts, use [cross-artifact assembly](./integration.md#multi-module-builds) or [apply the shipped mapping](./integration.md#reusing-a-shipped-artifacts-mapping).

### JSON fields have different names {/* #json-fields-have-different-names */}

Reflection-based serializers such as Gson or Jackson read field names at run time. Annotate fields with `@SerializedName` or `@JsonProperty`, or keep the DTO field names. The project's tests show `kotlinx.serialization` working under full renaming without keep rules, because its generated serializers call members directly rather than by name.

### A `ServiceLoader` provider class is not renamed {/* #a-serviceloader-provider-class-is-not-renamed */}

Obfaryn keeps classes registered under `META-INF/services` so `ServiceLoader` can find them. Since 1.3.0 it also prints a warning, which names the resource and the class. To let the class be renamed, exclude that resource (`excludeResources` / `--exclude-resource`).

### `SecurityException` at startup {/* #securityexception-at-startup */}

The integrity check found a JAR whose entries differ from the signed list. This happens when any tool (a shader, a signer, a repackaging step) modifies the JAR after Obfaryn. Apply integrity protection as the last step, and do not process a sealed JAR again.

### The application is slower {/* #the-application-is-slower */}

- Check whether methods were virtualized (`Methods virtualized` in the CLI output, or the virtualization report). Remove `@Virtualize` from frequently called methods or mark them with `@HotPath`.
- Prefer `controlFlow { mode = "light" }` to `dispatch` for speed-sensitive code, or disable control flow for specific methods with a rule.
- Use structural budgets to limit code growth, and measure on a representative workload.

### Stack traces have no line numbers {/* #stack-traces-have-no-line-numbers */}

Debug information is stripped by default. Use the mapping with `obfaryn deobfuscate-stacktrace` to restore class and method names. Line numbers cannot be restored; set `stripDebugInfo = false` (`--keep-debug-info`) if you need them.

## Virtualization {/* #virtualization */}

### "Cannot virtualize …: …" {/* #cannot-virtualize */}

In `strict` mode (the default), selecting a method that cannot be virtualized fails before transformation, with the reason. Remove the selection, mark the method with `@NoVirtualize`, or use `mode = "eligible"` (`--virtualization-mode eligible`) to leave unsupported methods as ordinary bytecode with a warning. Run with `--virtualization-analyze-only --virtualization-report FILE` to see all reasons.

### Nothing is virtualized {/* #nothing-is-virtualized */}

Virtualization is never automatic, not even with `protection = "strong"`. Select methods with `@Virtualize` or a method pattern. Zero virtualized methods is a valid result.

## Gradle {/* #gradle */}

### `obfuscateJar` task is missing {/* #obfuscatejar-task-is-missing */}

The task is registered only in projects that apply the `java` plugin (directly or through the Kotlin/JVM plugin) and have a `jar` or `shadowJar` task.

### A platform provider is not detected {/* #a-platform-provider-is-not-detected */}

Add the provider artifact to the `obfarynPlatform` configuration (not to `implementation`), and run `./gradlew listObfarynExtensions` to confirm it is visible. On the CLI, pass the provider JAR with `--extension` and check with `obfaryn list-extensions --extension JAR`.

## Getting help {/* #getting-help */}

Search or open an issue on [GitHub Issues](https://github.com/Obfaryn/Obfaryn/issues). Include the Obfaryn version (`obfaryn --version`), the configuration, the full error with `--stacktrace`, and, if possible, a small JAR that reproduces the problem. Do not attach mappings, reports or JARs that contain confidential code. Report security vulnerabilities privately as described in the [security policy](https://github.com/Obfaryn/.github/blob/main/SECURITY.md).
