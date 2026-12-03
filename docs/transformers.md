---
id: transformers
title: Obfuscation Transformers
description: Every standard transformation, how to enable it, what it costs and where its protection ends.
---

Obfaryn runs a pipeline of passes (transformers) over the classes in the input JAR. Each standard pass has a stable ID, which you use to replace or disable it (see [Customizing the pipeline](./integration.md#customizing-the-pipeline)).

| Pass ID | Transformation | Enabled by default |
| --- | --- | --- |
| `rename` | Class, method, field and package renaming | Yes |
| `string-encryption` | String literal encryption | Yes |
| `number-obfuscation` | Numeric constant obfuscation | Yes |
| `constant-fields` | Constant-field extraction for the literal passes | Yes, with the literal passes |
| `control-flow` | Block layout changes or keyed dispatch | With `protection = "strong"` or explicitly |
| `call-indirection` | `invokedynamic` call indirection | No |
| `prelink-runtime` | Explicit, bounded call preparation API | No |
| `integer-arithmetic` | Integer-expression rewriting | No |
| `virtualization` | Method virtualization | No; requires explicit selection |

Debug-information and metadata stripping, and integrity protection, are configured separately and described at the end of this page.

:::info[About the protection these passes provide]

Every transformation below changes representation only. Decoders, keys, runtime helpers and interpreters are embedded in the output JAR. Valid bytecode or a decompiler that fails on the output does not prove resistance to analysis or equivalent behavior. Test the transformed JAR, and measure performance on a representative workload.

:::

## Renaming {/* #renaming */}

`rename` gives classes, methods and fields short names and can relocate classes into one package (`flattenPackages` with `targetPackage`). Virtual methods are renamed together with their override family inside the JAR. Retained Kotlin metadata, Kotlin module maps and `module-info.class` `exports`/`opens` entries (under package flattening) are rewritten to match.

The renamer keeps names it cannot safely change; see [Configuration → Renaming](./configuration.md#renaming). The mapping file records every rename. Reapplying a mapping from a separately obfuscated artifact is described in [Integration](./integration.md#reusing-a-shipped-artifacts-mapping).

## String encryption {/* #string-encryption */}

`string-encryption` replaces eligible string literals with encoded payloads and a per-class decoder generated into the output.

- The default codec, `RollingStringEncryptionCodec`, masks UTF-16 code units using keyed state updates and ciphertext feedback. `XorStringEncryptionCodec` remains available for compatibility.
- Decoded strings are cached lazily in per-class slots and interned, so literal identity is preserved. Concurrent first reads may decode more than once.
- Oversized payloads are split into legal constant-pool chunks.

This is obfuscation, not cryptographic secrecy: the decoder and keys are in the output, and a decoded string remains reachable in memory after first use. Do not rely on it to hide credentials.

## Number obfuscation {/* #number-obfuscation */}

`number-obfuscation` replaces eligible numeric constants with expressions that compute the same JVM value. `float` and `double` values are produced through raw-bit conversion, preserving signed zero and NaN payloads. The default selector skips `int`/`long` constants from -1 to 1. Custom strategies and selectors are covered in [Integration](./integration.md#custom-number-and-string-algorithms).

## Constant fields {/* #constant-fields */}

`constant-fields` moves eligible `static final` and Kotlin `const val` string and numeric fields inside the application packages from `ConstantValue` attributes into class initialization, so the literal passes can transform them.

- Such fields stop being Java compile-time constants. Keep constants that are part of an external API.
- Explicitly kept fields are excluded.
- Classes with a superclass other than `Object`, or with any interfaces, keep their `ConstantValue` attributes, because supertype initialization may re-enter the class before its initializer runs. The report counts these as `initializationSkippedClasses`.

Disable extraction per type with `includeConstantFields = false` in the `string { }` or `number { }` block, or `--no-string-constant-fields` / `--no-number-constant-fields`.

## Control flow {/* #control-flow */}

`control-flow` is controlled by a mode, selected with `controlFlow { mode = "…" }` or `--control-flow-mode`:

| Mode | Behavior |
| --- | --- |
| `none` | Removes the pass completely, even under `strong` and for per-method requests. |
| `light` | Reorders basic blocks connected by direct JVM branches. Conditions and operand-stack transfers are not changed; no interpreter, boxing, helper calls or state dispatch are added. |
| `dispatch` | Rewrites eligible methods into keyed switch dispatch. Each transition derives the next state from the current state, and numeric payloads in transformed blocks are decoded using that state. Methods that cannot be flattened fall back to the `light` layout. |
| `inherit` (default) | Uses the legacy flags: `lightweightControlFlow` selects `light`; `controlFlow = true` or `protection = "strong"` selects `dispatch`; otherwise `none`. |

An explicit mode overrides the legacy flags and the protection level. Existing `tableswitch` and `lookupswitch` branches (including Kotlin `when`) can participate. Exception handlers are supported. Constructors, class initializers and oversized methods are excluded.

Cost and limits: `dispatch` adds integer operations that increase runtime cost. `light` adds jumps that can still affect JIT compilation; modern decompilers can reconstruct its blocks, and near-original speed is not guaranteed. Neither mode prevents symbolic recovery. Control flow forces frame recomputation, which can require dependency JARs on the classpath.

## Call indirection {/* #call-indirection */}

`call-indirection` (`calls { enabled = true }`, `--call-indirection`) replaces eligible static, virtual and interface calls with `invokedynamic`. Each call site stores encoded owner, member and descriptor strings with its own key. A generated Java 8 helper resolves the target with the original caller's lookup on first use and installs a `ConstantCallSite`, which the JVM can then optimize.

- Requires application packages or discovered entrypoints, and runs after renaming, so encoded references use final names.
- Skips constructors, class initializers, synthetic methods, special invocations, array owners, signature-polymorphic calls and selected caller-sensitive APIs. Existing lambdas and string-concatenation bootstrap sites are preserved.
- Calls can remain direct when encoded strings, code size or constant-pool growth would exceed class-file limits.
- Adds work at first linkage and can affect warm performance. An analyst can recover the keys and resolved handles.

### Explicit call preparation {/* #explicit-call-preparation */}

`prelinkCalls = true` (`calls { prelink = true }`, `--prelink-calls`) requires call indirection. It embeds a small API that your code can call at a chosen startup point to resolve call sites ahead of their first real use:

```kotlin title="build.gradle.kts"
dependencies {
  compileOnly("com.peco2282.obfaryn:obfaryn-runtime:<version>")
}
```

```kotlin
import com.peco2282.obfaryn.runtime.ProtectionRuntime

var offset = 0
while (true) {
  val prepared = ProtectionRuntime.prelink(Physics::class.java, offset, 32)
  if (prepared == 0) break
  offset += prepared
}
```

`prelink` does not invoke call targets, but it loads their classes (without initializing them) and does initialize the selected caller class. Resolution failures propagate. Preparation reduces decoding and lookup work at the first real invocation; it does not guarantee zero first-use latency. Embedding is validated for classpath JARs; module-path use is not separately validated.

## Integer arithmetic {/* #integer-arithmetic */}

`integer-arithmetic` (`arithmetic { enabled = true }`, `--integer-arithmetic`) rewrites bounded `int`/`long` addition, subtraction and XOR with keyed modular identities, preserving overflow, operand evaluation order and side effects. It does not rewrite floating-point arithmetic, multiplication, division, remainder or shifts. Constructors, initializers and synthetic methods are excluded. `maxOperationsPerMethod` (`--arithmetic-operations`, default 16) limits rewrites per method. Requires application packages. The JIT may simplify the added instructions, and an analyst can recover the identities.

## Method virtualization {/* #method-virtualization */}

`virtualization` translates selected methods into a typed intermediate representation that runs on an interpreter embedded in the output JAR. Obfaryn itself is not needed at run time.

Select methods with `@Virtualize` on a class or method. Pattern-based selection is experimental:

```kotlin title="build.gradle.kts"
@file:OptIn(com.peco2282.obfaryn.gradle.VirtualizeOptIn::class)

obfaryn {
  virtualize {
    methods = listOf("com/example/logic/Calc\\.compute\\(I\\)I")
    excludeMethods = listOf("com/example/logic/Calc\\.tick\\(.*")
    mode = "strict"        // strict or eligible
    runtimeGroupSize = 8
  }
}
```

- `strict` (default) fails before transformation if a selected method is unsupported; `eligible` leaves unsupported methods as ordinary bytecode and warns.
- Supported: int-like, reference, `float`, `long`, `double` and `void` returns; arrays, branches, loops, switches, class literals, typed exception handlers, `finally` blocks, throws and selected calls. Not virtualized: constructors, class initializers, monitors, arbitrary uninitialized objects and legacy subroutines.
- `runtimeGroupSize` (default 8, must be positive) sets the maximum number of methods per interpreter runtime. Groups stay inside the original package. Smaller groups increase class count and memory use.
- `@HotPath`, `@NoVirtualize` and exclusions take priority over selection. Platform providers exclude framework callbacks and the methods they call.

:::warning[Runtime cost]

A virtualized method runs on an interpreter instead of JIT-compiled bytecode. In the project's own synthetic measurement (500,000 warm-up and 500,000 measured calls of a method with branches, a loop, array access, a nested call and an exception handler), the median latency was roughly **60 times** that of the original, with the 99th percentile 60–100 times and noisier. Actual overhead depends on the method and the JVM. Virtualize infrequently called, sensitive methods only.

:::

The runtime is specialized from a Java template per group; method-to-program correspondence remains recoverable by analysis, and runtime code and keys are analyzable.

To check eligibility without writing a JAR:

```bash
obfaryn input.jar --virtualize-method 'com/example/.*' \
  --virtualization-analyze-only --virtualization-report virtualization.json
```

## Debug information and metadata {/* #debug-information-and-metadata */}

These settings are handled by the standard metadata transformer (ID `metadata-strip`):

- `stripDebugInfo` (default `true`) removes line numbers, source file names and local variable names. Stack traces from the output therefore have no line numbers.
- `stripMethodParameters` (default `true`) removes method parameter-name metadata.
- `stripGenericSignatures` (default `false`) removes generic signature attributes.
- `kotlinMetadataMode` (`auto`, `preserve`, `strip`) controls Kotlin metadata. See [Configuration](./configuration.md#metadata-and-debug-information).

## Integrity protection {/* #integrity-protection */}

When you supply **both** RSA keys, Obfaryn signs a SHA-256 list of the final JAR entry paths and contents with SHA256withRSA and embeds only the public key and a verifier:

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out private.pem
openssl pkey -in private.pem -pubout -out public.pem
obfaryn input.jar -o output.jar --integrity-private-key private.pem --integrity-public-key public.pem
```

Gradle uses `integrityPrivateKey` and `integrityPublicKey`. Keys must be RSA of at least 2048 bits; the private key must be unencrypted PKCS#8 (PEM or DER) and the public key X.509 SubjectPublicKeyInfo (PEM or DER). Mismatched keys fail before output. Keep the private key out of source control and out of distributed JARs.

Verification runs at the first eligible class initialization, needs a file-backed JAR and throws `SecurityException` when entries were altered, added, removed or duplicated. Directory entries, compression method and timestamps are not checked.

Limits: verification does not monitor files or memory continuously, and an attacker who can replace the verifier and embedded public key can bypass it. A signed input cannot be processed again. If another tool modifies the JAR after Obfaryn, the check fails; sign the final deployable artifact instead.

## Feature policies {/* #feature-policies */}

Feature policies decide which transformations may affect each method, using **original** JVM identities such as `com/example/Physics.step(I)I`. A policy can only restrict or permit a pass that is enabled for the run; it never registers a disabled pass.

```kotlin
import com.peco2282.obfaryn.annotations.*

@Protection(
  controlFlow = FlowProtection.LIGHT,
  callIndirection = ProtectionMode.DISABLED,
)
class Physics {
  @Protection(stringEncryption = ProtectionMode.ENABLED)
  @PerformanceBudget(maxAddedInstructions = 64, maxGrowthPercent = 175)
  fun step(n: Int): Int = n + 17
}
```

`@Protection` has `stringEncryption`, `numberObfuscation`, `callIndirection`, `integerArithmetic` and `constantFields` (`INHERIT`, `ENABLED`, `DISABLED`) and `controlFlow` (`INHERIT`, `NONE`, `LIGHT`, `DISPATCH`). Build-level rules do the same without source changes:

```kotlin
obfaryn {
  rules {
    method("com/example/Physics\\.step\\(I\\)I") {
      calls = false
      integerArithmetic = false
      controlFlow = "none"
      performance { maxAddedInstructions = 64 }
    }
  }
}
```

On the CLI, `--disable-feature FEATURE=REGEX` creates the same kind of rule. Features are `strings`, `numbers`, `control-flow`, `calls`, `integer-arithmetic` and `constant-fields`.

Precedence, strongest first:

1. Class exclusions and `@NoObfuscation`, `@RenameOnly`, `@HotPath`.
2. Method `@Protection` properties.
3. Class `@Protection` properties.
4. Matching rules (the last matching rule wins per feature).
5. Run defaults.

## Structural budgets {/* #structural-budgets */}

Budgets bound code growth per method for the class-local body passes (strings, numbers, constant extraction, control flow, integer arithmetic, call indirection):

```kotlin
obfaryn {
  performance {
    maxInputInstructions = 2000
    maxInputBranches = 128
    maxAddedInstructions = 256
    maxGrowthPercent = 175
    growthAllowanceInstructions = 64
    maxOutputCodeBytes = 60000
  }
}
```

Limits are instruction and byte counts, not time limits. Optional limits are unlimited by default; the class-file code-size limit always applies. The growth check permits `max(original × maxGrowthPercent / 100, original + growthAllowanceInstructions)` output instructions, cumulatively across passes.

Changes are committed **per class and pass**: if one method in a class exceeds a budget, that pass's changes to the whole class are rolled back, while earlier passes' changes remain. This can leave more code readable than a per-method rollback would. The per-method report (`--transformation-report`) records each decision and its reason.
