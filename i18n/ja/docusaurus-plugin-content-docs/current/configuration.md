---
id: configuration
title: 設定
description: 保護レベル、アプリケーションパッケージ、保持ルール、出力パス、Gradle DSLとCLIオプションの一覧。
---

Gradleプラグイン、CLI、Kotlin/JVM APIは同じエンジンを設定します。このページでは各設定をGradle Kotlin DSLで示し、対応するCLIオプションがあればあわせて示します。Groovy DSLでも同じブロック名とプロパティ名を使えます。

## 保護レベル {/* #protection-levels */}

| レベル | 効果 |
| --- | --- |
| `standard`（既定） | 文字列・数値リテラルの難読化、定数フィールドの抽出、リネーム、メタデータの整理。 |
| `strong` | `standard`のすべてに加え、制御フロー変換（適用可能な箇所ではキー付きディスパッチ）、ASMによる出力検証、フレームの再計算、出力の隣への仮想化レポートの書き出し。アプリケーションパッケージが必要です（後述）。 |

```kotlin title="build.gradle.kts"
obfaryn {
  protection = "strong"
  applicationPackages = listOf("com.example.myapp")
}
```

```bash
obfaryn input.jar --protection strong --application-package com.example.myapp
```

`strong`は仮想化するメソッドを**選びません**。仮想化には常に`@Virtualize`などの明示的な選択が必要です。`strong`では、アプリケーションパッケージ外の同梱クラスはメソッド本体と名前の変換から除外されます。リネームされたアプリケーション型への参照は引き続き更新されます。

## アプリケーションパッケージ {/* #application-packages */}

アプリケーションパッケージ（アプリケーションルートとも呼びます）は、どのクラスが自分のコードかをObfarynに伝えます。次の情報から決まります。

- `applicationPackages` / `--application-package`（複数指定可。ドット区切りのパッケージ名）
- 選択したプラットフォームプロバイダーが報告するエントリーポイント
- JARのマニフェストで宣言されたエントリーポイント

アプリケーションパッケージもエントリーポイントも分からない場合、strong保護、呼び出しの間接化、整数演算の変換はエラーになります。ルートが分かっている場合、その外にある同梱クラスは名前が保持されます。

## 保持ルールとアノテーション {/* #keep-rules-and-annotations */}

外部のコード、リフレクション、設定ファイルから参照される名前には保持ルールを使います。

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

上から順に、1つのクラス、1つのパッケージ内のクラス、パッケージとそのすべてのサブパッケージ、JVM記述子付きの1つのメソッド、1つのフィールドを保持します。CLIではルールごとに`--keep`を繰り返します。メソッドのルールには`()V`や`(Ljava/lang/String;)I`のようなJVM記述子を使います。

`obfaryn-annotations`アーティファクトはソースレベルのポリシーを提供します。これらはバイナリ保持で、実行時依存は追加しません。

| アノテーション | 効果 |
| --- | --- |
| `@KeepName` | 宣言の名前だけを保持します。本体は引き続き変換されます。 |
| `@RenameOnly` | リネームは許可し、本体の変換を抑止します。 |
| `@NoObfuscation` | リネームと本体の変換の両方を抑止します。 |
| `@HotPath` | 本体を文字列・数値・制御フロー・仮想化の変換から除外します。クラスに付けると定数フィールドの抽出も防ぎます。 |
| `@Virtualize` | クラスまたはメソッドを仮想化の対象に選びます。 |
| `@NoVirtualize` | 仮想化だけを除外します。ほかの本体パスは適用されます。 |
| `@Protection` | クラスまたはメソッド単位で個々の機能を有効・無効にします。[機能ポリシー](./transformers.md#feature-policies)を参照。 |
| `@PerformanceBudget` | クラスまたはメソッド単位で構造上限を上書きします。 |

メソッドのアノテーションは、クラスに付いた`@HotPath`、`@RenameOnly`、`@NoVirtualize`、`@Virtualize`を上書きします。クラスに付いた`@NoObfuscation`は上書きできません。同じ宣言に矛盾するアノテーション（`@Virtualize`と`@NoVirtualize`など）を付けると検証エラーになります。

## 除外 {/* #exclusions */}

除外は正規表現で指定し、元のJVM内部名（`com/example/Type`）、リソースパス、または`owner.method(descriptor)`の**全体**に一致する必要があります。不正なパターンは変換の前にエラーになります。

| Gradle | CLI | 効果 |
| --- | --- | --- |
| `excludeClasses` | `--exclude-class REGEX` | 本体の変更もリネームも行いません。これらのクラス内にある、リネームされた宣言への参照は更新されます。 |
| `excludeRenaming` | `--exclude-renaming REGEX` | 名前を変更しません。本体は変換されることがあります。 |
| `excludeResources` | `--exclude-resource REGEX` | リソースを変換しません。不要になったJAR署名は削除されます。 |

そのため、除外したエントリーが入力とバイト単位で同一になる保証はありません。

## 出力とマッピングのパス {/* #output-and-mapping-paths */}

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

`directory`の既定は`build/libs`、`fileName`の既定は`<入力名>-<outputSuffix>.jar`です。`file`で明示したパスは`directory`と`fileName`より優先されます。`mapping`の既定は出力JARの隣です。`outputSuffix`は既定の名前にだけ使われます。

CLIでは、`-o`/`--output`で出力JAR（既定は入力の隣の`INPUT-obfuscated.jar`）を、`--mapping`でマッピングのパス（既定は出力の隣の`*.mapping.txt`）を指定します。Gradleのパスはプロジェクトディレクトリからの相対パスです。入力・出力・マッピングは別のファイルである必要があります。また、入力やほかの成果物へのハードリンクやシンボリックリンクになっている出力パスも、何かを書き込む前に拒否されます。

## 再現可能な出力 {/* #reproducible-output */}

シードを設定すると出力を再現できます。入力、設定、シード、ツールのバージョンが同じなら、同じ出力になります。

```kotlin
obfaryn {
  seed = 123L
}
```

```bash
obfaryn input.jar --seed 123
```

JARエントリーの順序とタイムスタンプは既定で決定的です（Gradleでは`reproducible = true`）。同じシードでも、リリースによって生成される出力が変わることがあります。たとえば1.2.0ではそのような変更がありました。

## リテラル {/* #literals */}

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

`string { enabled }`はフラットなプロパティ`stringEncryption`と、`number { enabled }`は`numberObfuscation`と同じ値を共有します。`RollingStringEncryptionCodec()`が既定のコーデックです。

どちらのブロックも任意の乱数生成器`random`（`java.util.Random`）を受け付けます。省略すると実行の`seed`が使われます。numberブロックでは`strategy`と`selector`も指定できます。[独自の数値・文字列アルゴリズム](./integration.md#custom-number-and-string-algorithms)を参照してください。

CLI: `--no-string-encryption`、`--no-number-obfuscation`、`--no-string-constant-fields`、`--no-number-constant-fields`。

## メタデータとデバッグ情報 {/* #metadata-and-debug-information */}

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

| 設定 | CLI | 既定値 |
| --- | --- | --- |
| `stripDebugInfo`（行番号・ソース名・ローカル変数名） | `--keep-debug-info`で無効化 | `true` |
| `kotlinMetadataMode`（`auto`・`preserve`・`strip`） | `--preserve-kotlin-metadata`、`--strip-kotlin-metadata` | `auto` |
| `stripGenericSignatures` | `--strip-generic-signatures` | `false` |
| `stripMethodParameters` | `--keep-method-parameters`で無効化 | `true` |

`auto`と`preserve`はアプリケーションのKotlinメタデータを保持し、クラス名・型・JVMシグネチャ・モジュールマップをリネームに合わせて書き換えます。JAR全体からメタデータを削除するのは`strip`だけです。これによりKotlinリフレクションや`kotlinx.serialization`が動かなくなる場合があるため、実際の実行環境でテストしてください。未対応または未知のメタデータ形式は、安全でない書き換えをせず、出力前にエラーになります。

## リネーム {/* #renaming */}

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

CLI: `--no-rename`は3つすべてを無効にし、`--no-rename-classes`、`--no-rename-methods`、`--no-rename-fields`はそれぞれ1つずつ無効にします。`--flatten-packages`と`--target-package PACKAGE`は一緒に使う必要があります。フラット化なしでターゲットパッケージを指定すると拒否されます。

リネームは保守的に行われます。たとえば次の名前は保持されます。外部API（`Runnable.run`など）をオーバーライドする、または解決できない外部スーパークラスに依存するメソッドファミリー、enum定数名、アノテーション要素名、recordのコンポーネント、Kotlinコンパイラーの規約で必要な名前、プラットフォームとマニフェストのエントリーポイント、`META-INF/services`に登録された`ServiceLoader`プロバイダー。`Class.forName("…")`や`getDeclaredMethod("…")`のような定数文字列によるリフレクション参照は検出され、その対象が保持されます。静的に解決できないリフレクションの名前は警告になり、明示的な保持ルールが必要です。Obfarynは任意の設定ファイルに埋め込まれたクラス名を書き換えません。

## クラスパス上の依存関係 {/* #dependencies-on-the-classpath */}

階層解析、メソッドのリネーム、フレームの再計算には、JARが参照する型が必要です。Gradleプラグインは`runtimeClasspath`と`compileClasspath`を自動で渡します。追加するには`classpath = listOf("libs/extra.jar")`を使います。CLIでは依存JARやディレクトリごとに`--classpath`を繰り返します。

## レポート {/* #reports */}

| レポート | Gradle | CLI |
| --- | --- | --- |
| 件数と警告の要約（JSON） | — | `--report FILE` |
| メソッドごとの判定（JSON、スキーマバージョン2） | `reports { methods = "…" }` | `--transformation-report FILE` |
| 仮想化の適用可否（JSON） | `reports { virtualization = "…" }` | `--virtualization-report FILE` |

レポートには元の名前が含まれます。保護したJARと一緒に配布しないでください。

## CLIの引数ファイルとプリセット {/* #cli-argument-files-and-presets */}

オプションは入力JARの前後どちらにも置けます。`--option value`と`--option=value`の両方の形式を受け付けます。長い設定は、1行に1引数の引数ファイルに保存できます。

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

空白や`#`を含む値は引用符で囲んでください。**名前付きプリセット**は名前で見つける引数ファイルです。`--preset NAME`は、`--preset-dir DIR`（複数指定可）、カレントディレクトリの`.obfaryn/presets/`、`~/.obfaryn/presets/`の順に探し、最初に見つかった`NAME.args`に展開されます。

```bash
mkdir -p ~/.obfaryn/presets
printf -- '--platform paper\n--protection strong\n--control-flow-mode light\n' > ~/.obfaryn/presets/strong-paper.args
obfaryn input.jar --preset strong-paper -o output.jar
obfaryn list-presets
```

プリセット名には英字、数字、`-`、`_`、`.`を使えます。`--preset`、`--preset-dir`、`--stacktrace`は通常のオプション解析の前に処理されます。

## オプション一覧 {/* #option-reference */}

次の表は`obfaryn { }`のプロパティと、対応するCLIオプションの一覧です。ネストしたブロックは、別名関係にあるフラットなプロパティと値を共有し、最後の代入が有効になります。

| Gradle | CLI | 既定値 |
| --- | --- | --- |
| `platform` | `--platform ID` | `auto` |
| `additionalPlatforms` | `--also-platform ID` | なし |
| `platformOptions` | `--platform-option KEY=VALUE` | なし |
| `protection` | `--protection LEVEL` | `standard` |
| `seed` | `--seed N` | 未設定 |
| `applicationPackages` | `--application-package PACKAGE` | なし |
| `keep` | `--keep RULE` | なし |
| `excludeClasses` / `excludeRenaming` / `excludeResources` | `--exclude-class` / `--exclude-renaming` / `--exclude-resource` | なし |
| `classpath` | `--classpath PATH` | Gradle: プロジェクトのクラスパス |
| `appliedMappings` | `--apply-mapping FILE` | なし |
| `flattenPackages`, `targetPackage` | `--flatten-packages`, `--target-package` | 無効 |
| `rename { classes; methods; fields }` | `--no-rename`, `--no-rename-classes/-methods/-fields` | すべて`true` |
| `stringEncryption` / `string { enabled }` | `--no-string-encryption` | `true` |
| `numberObfuscation` / `number { enabled }` | `--no-number-obfuscation` | `true` |
| `string { includeConstantFields }` | `--no-string-constant-fields` | `true` |
| `number { includeConstantFields }` | `--no-number-constant-fields` | `true` |
| `stripDebugInfo` | `--keep-debug-info`（逆の意味） | `true` |
| `kotlinMetadataMode` | `--preserve-kotlin-metadata` / `--strip-kotlin-metadata` | `auto` |
| `stripGenericSignatures` | `--strip-generic-signatures` | `false` |
| `stripMethodParameters` | `--keep-method-parameters`（逆の意味） | `true` |
| `verifyOutput` | `--verify-output` | `false` |
| `recomputeFrames` | `--recompute-frames` | `false` |
| `controlFlow` | `--control-flow` | `false` |
| `lightweightControlFlow` | `--lightweight-control-flow` | `false` |
| `controlFlow { mode }` | `--control-flow-mode MODE` | `inherit` |
| `calls { enabled }` / `callIndirection` | `--call-indirection` | `false` |
| `calls { prelink }` / `prelinkCalls` | `--prelink-calls` | `false` |
| `arithmetic { enabled }` / `integerArithmetic` | `--integer-arithmetic` | `false` |
| `arithmetic { maxOperationsPerMethod }` | `--arithmetic-operations N` | `16` |
| `performance { … }` | `--max-input-instructions`, `--max-input-branches`, `--max-added-instructions`, `--max-growth-percent`, `--growth-allowance-instructions`, `--max-output-code-bytes` | 無制限。許容量`64`、コードバイト数`65535` |
| `rules { method(REGEX) { … } }` | `--disable-feature FEATURE=REGEX` | なし |
| `reports { methods }` / `transformationReport` | `--transformation-report FILE` | 未設定 |
| `virtualize { methods }` ¹ | `--virtualize-method REGEX` | なし |
| `virtualize { excludeMethods }` ¹ | `--exclude-virtualization REGEX` | なし |
| `virtualize { mode }` ¹ | `--virtualization-mode strict\|eligible` | `strict` |
| `virtualize { analyzeOnly }` ¹ | `--virtualization-analyze-only` | `false` |
| `virtualize { runtimeGroupSize }` ¹ | `--virtualization-runtime-group-size N` | `8` |
| `reports { virtualization }` | `--virtualization-report FILE` | 未設定 |
| `integrityPrivateKey`, `integrityPublicKey` | `--integrity-private-key`, `--integrity-public-key` | 未設定 |
| `packageIds` | `--package ID` | なし |
| `useDefaultPackage` | `--no-default-package`（逆の意味） | `true` |
| — | `--extension JAR` | 未設定 |
| — | `--dry-run` | 無効 |
| — | `--report FILE` | 未設定 |

¹ `virtualize { }`ブロックは実験的機能で、ビルドスクリプトの先頭に`@file:OptIn(com.peco2282.obfaryn.gradle.VirtualizeOptIn::class)`が必要です。

インストールしたバージョンのオプションは`obfaryn --help`または`obfaryn <command> --help`で確認してください。Gradle拡張（`obfaryn-gradle-plugin`）と`ObfuscationConfig`（`obfaryn-standard`）は<ApiReferenceLink>APIリファレンス</ApiReferenceLink>にも記載されています。
