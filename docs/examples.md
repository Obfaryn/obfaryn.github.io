---
id: examples
title: Examples
description: Copyable configurations for common Obfaryn tasks.
---

Each example is a starting point. Replace package names with your own, replace `<version>` with the version you use, and test the output JAR before distributing it.

## Keep a library's public API {/* #keep-a-librarys-public-api */}

A library is called by code you do not obfuscate, so its public names must stay stable. Keep the API packages and let everything else be renamed:

```kotlin title="build.gradle.kts"
obfaryn {
  applicationPackages = listOf("com.example.lib")
  keep = listOf("com.example.lib.api.**")
  verifyOutput = true
}
```

Constant fields that consumers compile against should also be kept, because extraction makes them stop being compile-time constants. After a release, compare the next build against the previous output:

```bash
obfaryn abi-diff --old build/previous/lib-obfuscated.jar build/libs/lib-obfuscated.jar
```

## Reproducible strong protection {/* #reproducible-strong-protection */}

```kotlin title="build.gradle.kts"
obfaryn {
  seed = 123L
  protection = "strong"
  applicationPackages = listOf("com.example.myapp")
  keep = listOf("com.example.myapp.PublicApi")
}
```

The CLI equivalent:

```bash
obfaryn input.jar -o output.jar --seed 123 --protection strong \
  --application-package com.example.myapp --keep com.example.myapp.PublicApi \
  --classpath libs/dependency.jar
```

Strong protection writes `output.virtualization.json` beside the output. Like the mapping, it contains original names and must not be distributed.

## Choose protection per method with annotations {/* #choose-protection-per-method-with-annotations */}

```kotlin title="build.gradle.kts"
dependencies {
  compileOnly("com.peco2282.obfaryn:obfaryn-annotations:<version>")
}
```

```kotlin
import com.peco2282.obfaryn.annotations.*

class Match {
  @HotPath
  fun monitorEntities() { /* called every tick: keep plain JVM bytecode */ }

  @Virtualize
  fun determineMatchResult(): Int = 1 // infrequent, sensitive logic

  @RenameOnly
  fun updateProjectilePositions() { /* rename, but do not change the body */ }

  @NoObfuscation
  fun externallyReferencedEntryPoint() { /* keep the name and the body */ }
}
```

`@Virtualize` has a large runtime cost; see [Method virtualization](./transformers.md#method-virtualization).

## Light control flow and call indirection without virtualization {/* #light-control-flow-and-call-indirection-without-virtualization */}

```kotlin title="build.gradle.kts"
obfaryn {
  applicationPackages += "com.example"
  protection = "strong"
  controlFlow { mode = "light" }
  calls { enabled = true }
  reports { methods = "build/reports/obfaryn/methods.json" }
}
```

```bash
obfaryn app.jar --platform generic --application-package com.example \
  --protection strong --control-flow-mode light --call-indirection \
  --transformation-report methods.json
```

## Exclude one hot method from selected features {/* #exclude-one-hot-method-from-selected-features */}

```kotlin title="build.gradle.kts"
obfaryn {
  rules {
    method("com/example/Physics\\.step\\(I\\)I") {
      calls = false
      integerArithmetic = false
      controlFlow = "none"
    }
  }
}
```

```bash
obfaryn app.jar --application-package com.example --call-indirection --integer-arithmetic \
  --disable-feature 'calls=com/example/Physics\.step\(I\)I' \
  --disable-feature 'integer-arithmetic=com/example/Physics\.step\(I\)I'
```

Quote regular expressions so the shell does not interpret them. Method patterns use JVM internal names (`/`); application packages use dotted names (`.`).

## Preview without writing a JAR {/* #preview-without-writing-a-jar */}

```bash
obfaryn input.jar --dry-run
```

`--dry-run` transforms in memory and prints the planned counts and renames without writing an output JAR or a mapping.

To check which methods could be virtualized:

```bash
obfaryn input.jar --virtualize-method 'com/example/.*' \
  --virtualization-analyze-only --virtualization-report virtualization.json
```

## Keep a summary report for CI {/* #keep-a-summary-report-for-ci */}

```bash
obfaryn input.jar -o build/output.jar \
  --report build/obfaryn-summary.json \
  --transformation-report build/obfaryn-methods.json \
  --verify-output
```

`--report` writes counts and warnings; `--transformation-report` writes per-method decisions. Store both as private build artifacts, not alongside the published JAR.

To find out why a class was or was not transformed:

```bash
obfaryn diagnose --transformation-report build/obfaryn-methods.json \
  --mapping build/output.mapping.txt --jar build/output.jar com.example.Physics
```

## Reuse a long command line {/* #reuse-a-long-command-line */}

```text title="release.args"
--protection strong
--application-package com.example.myapp
--seed 42
--keep 'com.example.myapp.api.**'
--verify-output
```

```bash
obfaryn app.jar -o app-obfuscated.jar @release.args
```

Save it as `.obfaryn/presets/release.args` (relative to the directory you run `obfaryn` from) to use `--preset release` instead.

## Restore names in a stack trace {/* #restore-names-in-a-stack-trace */}

```bash
obfaryn deobfuscate-stacktrace --mapping app-obfuscated.mapping.txt crash.txt
```

Keep the mapping of every released build. Mappings and outputs belong together: a mapping from another run does not describe the output.

## Integrity protection {/* #integrity-protection */}

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out private.pem
openssl pkey -in private.pem -pubout -out public.pem
obfaryn input.jar -o output.jar \
  --integrity-private-key private.pem --integrity-public-key public.pem
```

Run this as the last step that modifies the JAR. See [Integrity protection](./transformers.md#integrity-protection) for what the check does and does not detect.

## More examples {/* #more-examples */}

- [Integration](./integration.md): Paper, Spring Boot, Minecraft mod loaders, multi-module builds and the API.
- [Custom extension example](https://github.com/Obfaryn/Obfaryn/tree/main/examples/custom-extension) in the Obfaryn repository.
