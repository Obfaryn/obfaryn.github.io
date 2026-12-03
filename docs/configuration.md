---
id: configuration
title: Configuration
description: Protection levels, application packages, keep rules, output paths and the full Gradle DSL and CLI option reference.
---

The Gradle plugin, the CLI and the Kotlin/JVM API configure the same engine. This page shows each setting in the Gradle Kotlin DSL and, where one exists, the equivalent CLI option. The Groovy DSL accepts the same blocks and property names.

## Protection levels {/* #protection-levels */}

| Level | Effect |
| --- | --- |
| `standard` (default) | String and number literal obfuscation, constant-field extraction, renaming and metadata cleanup. |
| `strong` | Everything in `standard`, plus control-flow transformation (keyed dispatch where eligible), ASM output validation, frame recomputation, and a virtualization report written beside the output. Requires application packages (see below). |

```kotlin title="build.gradle.kts"
obfaryn {
  protection = "strong"
  applicationPackages = listOf("com.example.myapp")
}
```

```bash
obfaryn input.jar --protection strong --application-package com.example.myapp
```

`strong` does **not** select any method for virtualization. Virtualization always requires an explicit selection, such as `@Virtualize`. Under `strong`, bundled classes outside the application packages are excluded from body and name transformations; references to renamed application types are still updated.

## Application packages {/* #application-packages */}

Application packages (also called application roots) tell Obfaryn which classes are your own code. They come from:

- `applicationPackages` / `--application-package` (repeatable, dotted package names);
- entrypoints reported by the selected platform provider;
- entrypoints declared in the JAR manifest.

Strong protection, call indirection and integer arithmetic fail with an error when no application package or entrypoint is known. When roots are known, bundled classes outside them keep their names.

## Keep rules and annotations {/* #keep-rules-and-annotations */}

Use keep rules for names that external code, reflection or configuration files refer to.

```kotlin
obfaryn {
  keep = listOf(
    "com.example.api.PublicApi",          // one class
    "com.example.api.*",                  // classes in one package
    "com.example.model.**",               // a package and all subpackages
    "com.example.Plugin#onEnable()V",     // one method, with its JVM descriptor
    "com.example.Config#version",         // one field
  )
}
```

On the CLI, repeat `--keep` for each rule. Method rules use JVM descriptors such as `()V` or `(Ljava/lang/String;)I`.

The `obfaryn-annotations` artifact provides source-level policies. They have binary retention and add no runtime dependency:

| Annotation | Effect |
| --- | --- |
| `@KeepName` | Keeps the declaration's name only. Its body can still be transformed. |
| `@RenameOnly` | Allows renaming but suppresses body transformations. |
| `@NoObfuscation` | Suppresses both renaming and body transformations. |
| `@HotPath` | Excludes the body from string, number, control-flow and virtualization transformations. On a class, also prevents constant-field extraction. |
| `@Virtualize` | Selects a class or method for virtualization. |
| `@NoVirtualize` | Opts out of virtualization only; other body passes still apply. |
| `@Protection` | Enables or disables individual features per class or method. See [Feature policies](./transformers.md#feature-policies). |
| `@PerformanceBudget` | Overrides structural budgets per class or method. |

A method annotation overrides a class-level `@HotPath`, `@RenameOnly`, `@NoVirtualize` or `@Virtualize`. A class-level `@NoObfuscation` cannot be overridden. Contradictory annotations on the same declaration, such as `@Virtualize` together with `@NoVirtualize`, fail validation.

## Exclusions {/* #exclusions */}

Exclusions are regular expressions that must match the **whole** original JVM internal name (`com/example/Type`), resource path, or `owner.method(descriptor)`. Invalid patterns fail before any transformation.

| Gradle | CLI | Effect |
| --- | --- | --- |
| `excludeClasses` | `--exclude-class REGEX` | No body changes and no renaming. References to renamed declarations inside these classes are still updated. |
| `excludeRenaming` | `--exclude-renaming REGEX` | No name changes; bodies can still be transformed. |
| `excludeResources` | `--exclude-resource REGEX` | No resource transformation. Obsolete JAR signatures are still removed. |

Excluded entries are therefore not guaranteed to be byte-identical to the input.

## Output and mapping paths {/* #output-and-mapping-paths */}

```kotlin
obfaryn {
  output {
    directory = "build/obfaryn"        // default: build/libs
    fileName = "app-obfuscated.jar"    // default: <input name>-<outputSuffix>.jar
    // file = "dist/protected.jar"     // explicit path; overrides directory and fileName
    mapping = "build/mappings/app.txt" // default: beside the output JAR
  }
  outputSuffix = "obfuscated"          // used only for default names
}
```

On the CLI, `-o`/`--output` sets the output JAR (default `INPUT-obfuscated.jar` beside the input) and `--mapping` sets the mapping path (default `*.mapping.txt` beside the output). Paths in Gradle are relative to the project directory. The input, output and mapping must be different files; Obfaryn also rejects output paths that are hard or symbolic links to inputs or other artifacts, before writing anything.

## Reproducible output {/* #reproducible-output */}

Set a seed to make output reproducible. The same input, settings, seed and tool version produce the same output.

```kotlin
obfaryn {
  seed = 123L
}
```

```bash
obfaryn input.jar --seed 123
```

JAR entry ordering and timestamps are deterministic by default (`reproducible = true` in Gradle). Releases can change generated output for the same seed; the 1.2.0 release did so, for example.

## Literals {/* #literals */}

```kotlin
obfaryn {
  string {
    enabled = true                  // same value as the flat stringEncryption property
    includeConstantFields = true
    // strategy = RollingStringEncryptionCodec()   // the default codec
  }
  number {
    enabled = true                  // same value as numberObfuscation
    includeConstantFields = true
  }
}
```

Both blocks accept an optional `random` generator (`java.util.Random`); when it is omitted, the run's `seed` is used. The number block also accepts `strategy` and `selector`; see [Custom number and string algorithms](./integration.md#custom-number-and-string-algorithms).

CLI: `--no-string-encryption`, `--no-number-obfuscation`, `--no-string-constant-fields`, `--no-number-constant-fields`.

## Metadata and debug information {/* #metadata-and-debug-information */}

```kotlin
obfaryn {
  metadata {
    stripDebugInfo = true            // line numbers, source names, local variable names
    kotlinMetadataMode = "auto"      // auto, preserve or strip
    stripGenericSignatures = false
    stripMethodParameters = true
  }
}
```

| Setting | CLI | Default |
| --- | --- | --- |
| `stripDebugInfo` | `--keep-debug-info` disables it | `true` |
| `kotlinMetadataMode` | `--preserve-kotlin-metadata`, `--strip-kotlin-metadata` | `auto` |
| `stripGenericSignatures` | `--strip-generic-signatures` | `false` |
| `stripMethodParameters` | `--keep-method-parameters` disables it | `true` |

`auto` and `preserve` keep application Kotlin metadata and rewrite class names, types, JVM signatures and module maps to match the renames. Only `strip` removes metadata throughout the JAR; that can break Kotlin reflection and `kotlinx.serialization`, so test in the target runtime. Unsupported or unknown metadata formats fail before output instead of being rewritten unsafely.

## Renaming {/* #renaming */}

```kotlin
obfaryn {
  rename {
    classes = true
    methods = true
    fields = true
  }
  flattenPackages = true
  targetPackage = "com.example.hidden"
}
```

CLI: `--no-rename` disables all three; `--no-rename-classes`, `--no-rename-methods` and `--no-rename-fields` disable one each. `--flatten-packages` and `--target-package PACKAGE` must be used together; a target package without flattening is rejected.

Renaming is conservative. Among others, it keeps the names of method families that override an external API (such as `Runnable.run`) or depend on an unresolved external superclass, enum constant names, annotation element names, record components, names required by Kotlin compiler conventions, platform and manifest entrypoints, and `ServiceLoader` providers registered under `META-INF/services`. Constant-string reflective lookups such as `Class.forName("…")` and `getDeclaredMethod("…")` are detected and their targets kept; reflective names that cannot be resolved statically produce a warning and need an explicit keep rule. Obfaryn does not rewrite class names embedded in arbitrary configuration files.

## Dependencies on the classpath {/* #dependencies-on-the-classpath */}

Hierarchy analysis, method renaming and frame recomputation need the types your JAR refers to. The Gradle plugin automatically supplies `runtimeClasspath` and `compileClasspath`; add more with `classpath = listOf("libs/extra.jar")`. On the CLI, repeat `--classpath` for each dependency JAR or directory.

## Reports {/* #reports */}

| Report | Gradle | CLI |
| --- | --- | --- |
| Summary counts and warnings (JSON) | — | `--report FILE` |
| Per-method decisions (JSON, schema version 2) | `reports { methods = "…" }` | `--transformation-report FILE` |
| Virtualization eligibility (JSON) | `reports { virtualization = "…" }` | `--virtualization-report FILE` |

Reports contain original names. Do not distribute them with the protected JAR.

## CLI argument files and presets {/* #cli-argument-files-and-presets */}

Options can appear before or after the input JAR, and accept both `--option value` and `--option=value`. Long configurations can be stored in an argument file, one argument per line:

```text title="obfaryn.args"
input.jar
--output "build/protected jars/output.jar"
--seed 42
--keep 'com.example.api.**'
--keep-debug-info
```

```bash
obfaryn @obfaryn.args
```

Quote values that contain spaces or `#`. A **named preset** is an argument file found by name: `--preset NAME` expands to `NAME.args` from the first directory that contains it, searching `--preset-dir DIR` (repeatable), then `.obfaryn/presets/` in the current directory, then `~/.obfaryn/presets/`.

```bash
mkdir -p ~/.obfaryn/presets
printf -- '--platform paper\n--protection strong\n--control-flow-mode light\n' > ~/.obfaryn/presets/strong-paper.args
obfaryn input.jar --preset strong-paper -o output.jar
obfaryn list-presets
```

A preset name may contain letters, digits, `-`, `_` and `.`. `--preset`, `--preset-dir` and `--stacktrace` are processed before normal option parsing.

## Option reference {/* #option-reference */}

The table lists `obfaryn { }` properties with their CLI equivalents. Nested blocks share values with the flat properties they alias; the last assignment wins.

| Gradle | CLI | Default |
| --- | --- | --- |
| `platform` | `--platform ID` | `auto` |
| `additionalPlatforms` | `--also-platform ID` | empty |
| `platformOptions` | `--platform-option KEY=VALUE` | empty |
| `protection` | `--protection LEVEL` | `standard` |
| `seed` | `--seed N` | none |
| `applicationPackages` | `--application-package PACKAGE` | empty |
| `keep` | `--keep RULE` | empty |
| `excludeClasses` / `excludeRenaming` / `excludeResources` | `--exclude-class` / `--exclude-renaming` / `--exclude-resource` | empty |
| `classpath` | `--classpath PATH` | Gradle: project classpaths |
| `appliedMappings` | `--apply-mapping FILE` | empty |
| `flattenPackages`, `targetPackage` | `--flatten-packages`, `--target-package` | off |
| `rename { classes; methods; fields }` | `--no-rename`, `--no-rename-classes/-methods/-fields` | all `true` |
| `stringEncryption` / `string { enabled }` | `--no-string-encryption` | `true` |
| `numberObfuscation` / `number { enabled }` | `--no-number-obfuscation` | `true` |
| `string { includeConstantFields }` | `--no-string-constant-fields` | `true` |
| `number { includeConstantFields }` | `--no-number-constant-fields` | `true` |
| `stripDebugInfo` | `--keep-debug-info` (inverse) | `true` |
| `kotlinMetadataMode` | `--preserve-kotlin-metadata` / `--strip-kotlin-metadata` | `auto` |
| `stripGenericSignatures` | `--strip-generic-signatures` | `false` |
| `stripMethodParameters` | `--keep-method-parameters` (inverse) | `true` |
| `verifyOutput` | `--verify-output` | `false` |
| `recomputeFrames` | `--recompute-frames` | `false` |
| `controlFlow` | `--control-flow` | `false` |
| `lightweightControlFlow` | `--lightweight-control-flow` | `false` |
| `controlFlow { mode }` | `--control-flow-mode MODE` | `inherit` |
| `calls { enabled }` / `callIndirection` | `--call-indirection` | `false` |
| `calls { prelink }` / `prelinkCalls` | `--prelink-calls` | `false` |
| `arithmetic { enabled }` / `integerArithmetic` | `--integer-arithmetic` | `false` |
| `arithmetic { maxOperationsPerMethod }` | `--arithmetic-operations N` | `16` |
| `performance { … }` | `--max-input-instructions`, `--max-input-branches`, `--max-added-instructions`, `--max-growth-percent`, `--growth-allowance-instructions`, `--max-output-code-bytes` | unlimited; allowance `64`; code bytes `65535` |
| `rules { method(REGEX) { … } }` | `--disable-feature FEATURE=REGEX` | none |
| `reports { methods }` / `transformationReport` | `--transformation-report FILE` | none |
| `virtualize { methods }` ¹ | `--virtualize-method REGEX` | empty |
| `virtualize { excludeMethods }` ¹ | `--exclude-virtualization REGEX` | empty |
| `virtualize { mode }` ¹ | `--virtualization-mode strict\|eligible` | `strict` |
| `virtualize { analyzeOnly }` ¹ | `--virtualization-analyze-only` | `false` |
| `virtualize { runtimeGroupSize }` ¹ | `--virtualization-runtime-group-size N` | `8` |
| `reports { virtualization }` | `--virtualization-report FILE` | none |
| `integrityPrivateKey`, `integrityPublicKey` | `--integrity-private-key`, `--integrity-public-key` | none |
| `packageIds` | `--package ID` | empty |
| `useDefaultPackage` | `--no-default-package` (inverse) | `true` |
| — | `--extension JAR` | none |
| — | `--dry-run` | off |
| — | `--report FILE` | none |

¹ The `virtualize { }` block is experimental and requires `@file:OptIn(com.peco2282.obfaryn.gradle.VirtualizeOptIn::class)` at the top of the build script.

Run `obfaryn --help` or `obfaryn <command> --help` for the options of your installed version. The Gradle extension (`obfaryn-gradle-plugin`) and `ObfuscationConfig` (`obfaryn-standard`) are also documented in the <ApiReferenceLink>API Reference</ApiReferenceLink>.
