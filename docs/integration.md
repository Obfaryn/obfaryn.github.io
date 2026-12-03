---
id: integration
title: Integration
description: Platform providers for Paper, Spring Boot and Minecraft mod loaders, multi-module builds, mapping reuse, the Kotlin/JVM API and extensions.
---

## Platform providers {/* #platform-providers */}

A platform provider knows the conventions of a framework: which classes it loads by name, which resources it reads and which callbacks are performance-sensitive. It supplies keep rules and virtualization exclusions for that framework so you do not have to write them by hand.

`platform = "auto"` (the default) selects a provider by detection among the installed providers. `generic` selects none. Providers are published as separate artifacts:

| Platform ID | Artifact | Detected from |
| --- | --- | --- |
| `paper` | `obfaryn-platform-paper` | `paper-plugin.yml` or `plugin.yml` |
| `springboot` | `obfaryn-platform-springboot` | A `@SpringBootApplication` class or a `Start-Class` manifest attribute |
| `fabric`, `forge`, `neoforge` | `obfaryn-platform-mc-mod` | `fabric.mod.json`, `META-INF/mods.toml`, `META-INF/neoforge.mods.toml`, or the loader's entrypoint marker |

### Gradle {/* #gradle */}

```kotlin title="build.gradle.kts"
dependencies {
  obfarynPlatform("com.peco2282.obfaryn:obfaryn-platform-paper:<version>")
  // or obfaryn-platform-springboot, or obfaryn-platform-mc-mod
}

obfaryn {
  platform = "paper"   // or "springboot", "fabric", "forge", "neoforge", or "auto"
}
```

Use the same version for the provider as for the plugin. The provider is loaded only during obfuscation and is not added to your application or the output JAR. Run `./gradlew listObfarynExtensions` to see which providers are visible.

### CLI {/* #cli */}

Download the provider JAR (for example from Maven Central) and pass it with `--extension`:

```bash
obfaryn input.jar --extension obfaryn-platform-paper-<version>.jar --platform paper
obfaryn list-extensions --extension obfaryn-platform-paper-<version>.jar
```

The published platform JARs include the `obfaryn-platform-kit` code they need, so only the selected platform JAR is required.

Additional providers can be composed with `--also-platform ID` (Gradle: `additionalPlatforms`); additional platforms must be named explicitly, not `auto`. Provider-specific settings are passed with `--platform-option KEY=VALUE` (Gradle: `platformOptions`).

### Paper {/* #paper */}

The Paper provider reads the `main`, `bootstrapper` and `loader` entries of `plugin.yml` / `paper-plugin.yml` as entrypoints and keeps those descriptor files unchanged. It excludes lifecycle callbacks, `@EventHandler` methods, `Runnable`/`BukkitRunnable.run()`, and the methods they call inside the JAR from virtualization. It does not infer performance sensitivity from method names such as `tick`; mark other frequently called methods with `@HotPath`.

A starting point for a Paper fat JAR without virtualization:

```kotlin title="build.gradle.kts"
obfaryn {
  platform = "paper"
  applicationPackages += "com.example.plugin"
  protection = "strong"
  lightweightControlFlow = true
  callIndirection = true
  flattenPackages = true
  targetPackage = "com.example.plugin"
}
```

Without `@Virtualize` or explicit selectors, this configuration virtualizes nothing. For keyed dispatch instead of the light layout, set `lightweightControlFlow = false` (at additional runtime cost).

Paper's automatic exclusions also apply to pattern-based virtualization selections. Explicit `@Virtualize` annotations override them. `platformOptions["virtualization-protect-hot-paths"] = "false"` (CLI: `--platform-option virtualization-protect-hot-paths=false`) disables the automatic lifecycle, event and scheduler exclusions for pattern selections; this can substantially increase tick cost.

**`@PaperCache`.** The Paper provider can also embed a per-class lazy cache. Annotate a public `Supplier<T>` implementation that has a public no-argument constructor with `@PaperCache`, add the Paper provider as a compile-only dependency, and call `PaperCaches.get(MyFactory.class)`; `PaperCaches.invalidate(…)` forces recomputation. During obfuscation the annotation is removed and the cache classes are added to the output JAR, so nothing from Obfaryn is needed at run time. The cache holds one value per factory class (per class loader), caches `null`, and retries after an exception. It is for immutable shared data; it does not move Bukkit API initialization to the main thread.

### Spring Boot {/* #spring-boot */}

The Spring Boot provider does not require Spring jars on the classpath. It keeps `@Scheduled`, `@EventListener` and `@Async` methods, the application's `main` method, and whatever they call, out of virtualization. Types annotated with `@ConfigurationProperties` keep their class name and public member names so external property keys still bind; for an annotated factory method, the method name and the public contract of its return type are kept.

It does not unpack the nested `BOOT-INF/classes` and `BOOT-INF/lib` layout of a Spring Boot executable JAR. Obfuscate a plain (non-fat) JAR or exploded classes, and repackage afterwards.

### Fabric, Forge and NeoForge {/* #fabric-forge-and-neoforge */}

The `obfaryn-platform-mc-mod` artifact contains three providers. Each keeps mod and entrypoint class names and loader resources verbatim. Forge and NeoForge also keep `@SubscribeEvent` handlers and what they call as plain bytecode. Fabric registers callbacks as lambdas, so it declares no annotation-based exclusions. The project's tests do not establish compatibility with every mod or loader version.

## Multi-module builds {/* #multi-module-builds */}

When an internal API, its implementation and the application are separate JARs, obfuscating them one at a time breaks the references between them. **Cross-artifact assembly** (experimental) obfuscates several JARs in one naming universe, writing one output JAR per input and a single mapping.

```kotlin title="build.gradle.kts (root)"
plugins { id("com.peco2282.obfaryn") version "<version>" }

obfarynAssembly {
  artifact(project(":api"))
  artifact(project(":impl"))
  artifact(project(":app"))
  rename { classes = true; methods = true; fields = true }
  seed = 7L
}
```

Run `./gradlew obfuscateAssembly`. Each subproject still configures its own body passes in its own `obfaryn { }` block; renaming is decided once for the whole program. The default mapping is `build/obfaryn/assembly.mapping.txt`.

```bash
obfaryn assemble \
  -a api=api.jar \
  -a impl=impl.jar \
  -a app=app.jar=build/app-obf.jar \
  --artifact-args app=app.args \
  --seed 7 \
  --mapping build/assembly.mapping.txt
```

Limits: duplicate class names across artifacts are rejected; per-artifact call indirection, prelinking and integrity protection are rejected; writing several JARs is not a single transaction, so a failure can leave only some outputs written.

## Reusing a shipped artifact's mapping {/* #reusing-a-shipped-artifacts-mapping */}

If an obfuscated artifact (for example an internal API) has already been shipped and a consumer is obfuscated later in a separate build, re-apply the first artifact's mapping so the consumer's references match the shipped names:

```bash
obfaryn app.jar --output app-obf.jar \
  --application-package app \
  --apply-mapping api.mapping.txt --classpath api-obf.jar
```

In Gradle, set `appliedMappings = listOf("api.mapping.txt")` and keep the obfuscated dependency on the classpath. Obfaryn rejects a class that appears in both an applied mapping and the input, conflicting applied mappings, and a mapping whose artifact on the classpath differs from the one it was produced for.

## Kotlin/JVM API {/* #kotlinjvm-api */}

Embed the engine with `obfaryn-standard`:

```kotlin title="build.gradle.kts"
dependencies {
  implementation("com.peco2282.obfaryn:obfaryn-standard:<version>")
}
```

```kotlin
import com.peco2282.obfaryn.core.ObfuscationConfig
import com.peco2282.obfaryn.core.Obfuscator
import java.nio.file.Paths

val config = ObfuscationConfig(
  platform = "paper",
  seed = 42,
  platformConfiguration = {
    keepClass("com.example.PublicApi")
    keepMethod("com.example.Plugin", "publicEntry", "()V")
    keepResource("config.yml")
  },
)
val result = Obfuscator(config).obfuscate(Paths.get("input.jar"), Paths.get("output.jar"))
println(result.warnings)
```

`Obfuscator`, `ObfuscationConfig` and `ObfuscationResult` are the stable embedding surface. `ObfuscationConfig.lightweight()` disables string and number transformations while keeping renaming and metadata cleanup. Keep all Obfaryn modules on the same version; the 1.2.0 upgrade notes state that binary compatibility of `ObfuscationConfig`'s constructor is not guaranteed across that change, so recompile embedding code when upgrading.

See the <ApiReferenceLink>API Reference</ApiReferenceLink> for every parameter.

## Customizing the pipeline {/* #customizing-the-pipeline */}

Add, replace or disable passes in Gradle with a `pipeline { }` block. It runs against a fresh registry for each execution, so construct stateful transformers inside it:

```kotlin title="build.gradle.kts"
import com.peco2282.obfaryn.api.transformer.*

obfaryn {
  pipeline {
    add(MyTransformer())
    // disable("number-obfuscation")
    // replace("string-encryption", MyStringTransformer()) // must keep the same ID
  }
}
```

The API equivalent is a `PipelineConfigurer` passed to `Obfuscator(config, pipelineConfigurers = listOf(…))`. Duplicate IDs, unknown replacement or removal IDs, missing `requires` dependencies and dependency cycles fail before any pass runs. Passes are ordered by dependencies first, then by `order`, then by ID.

### Distributing an extension as a JAR {/* #distributing-an-extension-as-a-jar */}

A `PipelineConfigurer` only works inside your own launcher or a Gradle build script. To distribute a reusable extension, implement `TransformationPackageProvider` and register it in `META-INF/services/com.peco2282.obfaryn.api.assembly.TransformationPackageProvider`. Installed packages never run implicitly; select them by ID with `--package ID` (CLI, together with `--extension JAR`) or `packageIds` (Gradle, with the JAR on `obfarynPlatform`).

A custom framework integration implements `PlatformProvider` and `Platform` from `obfaryn-api` and is registered in `META-INF/services/com.peco2282.obfaryn.api.PlatformProvider`. The provider's `detect`, `entrypoints` and `configure` methods supply detection, entrypoints and keep or virtualization rules.

Extensions compile against `obfaryn-api` alone. The Obfaryn repository contains a runnable [API-only extension example](https://github.com/Obfaryn/Obfaryn/tree/main/examples/custom-extension) and a step-by-step [API development guide](https://github.com/Obfaryn/Obfaryn/blob/main/obfaryn-api/README.md).

### Custom number and string algorithms {/* #custom-number-and-string-algorithms */}

- `NumberObfuscationStrategy` generates expressions (`generateInt`, `generateLong`; `float`/`double` default to raw-bit conversion). Return `null` to skip a constant.
- `NumberObfuscationSelector` decides which sites to transform, for example `DefaultNumberObfuscationSelector() and NumberObfuscationSelector.probability(0.75)`.
- `StringEncryptionCodec` pairs `encrypt(value, key)` with `generateDecryptor(owner, method)`, which emits the runtime decoder.

```kotlin title="build.gradle.kts"
obfaryn {
  number {
    strategy = MyNumberStrategy()
    selector = NumberObfuscationSelector { site, random -> random.nextInt(100) < 70 }
  }
  string {
    strategy = MyStringCodec()
  }
}
```

Generated code may reference only classes that exist in the output's runtime; codec and strategy classes are not bundled automatically. More variants do not by themselves guarantee stronger resistance to analysis.

## Build and CI tooling {/* #build-and-ci-tooling */}

| Command | Purpose |
| --- | --- |
| `obfaryn diagnose --transformation-report FILE [--mapping FILE] [--jar FILE] TARGET` | Explains which passes touched a class or method and why. Names may be original or obfuscated. `--jar` verifies the mapping's provenance against the output. |
| `obfaryn abi-diff --old OLD.jar NEW.jar` | Reports public or protected members that a consumer compiled against the previous output would lose. Exits non-zero on a break. |
| `obfaryn deobfuscate-stacktrace --mapping FILE STACKTRACE` | Restores names in a stack trace. |
| `obfaryn list-extensions [--extension JAR]` | Lists visible platform and package providers. |
| `obfaryn list-presets [--preset-dir DIR]` | Lists named presets. |

`diagnose` and `abi-diff` are available from version 1.3.0 of the CLI. Both accept `--json`.
