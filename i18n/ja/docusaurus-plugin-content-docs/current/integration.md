---
id: integration
title: 連携
description: Paper、Spring Boot、Minecraft Modローダー向けのプラットフォームプロバイダー、マルチモジュールビルド、マッピングの再利用、Kotlin/JVM API、拡張。
---

## プラットフォームプロバイダー {/* #platform-providers */}

プラットフォームプロバイダーは、フレームワークの規約を知っています。どのクラスが名前で読み込まれるか、どのリソースが読まれるか、どのコールバックが性能上重要かといった情報です。プロバイダーがそのフレームワーク向けの保持ルールと仮想化の除外を提供するため、自分で書く必要がありません。

`platform = "auto"`（既定）は、インストールされたプロバイダーの中から検出によって選びます。`generic`はどれも選びません。プロバイダーは別のアーティファクトとして公開されています。

| プラットフォームID | アーティファクト | 検出の手がかり |
| --- | --- | --- |
| `paper` | `obfaryn-platform-paper` | `paper-plugin.yml`または`plugin.yml` |
| `springboot` | `obfaryn-platform-springboot` | `@SpringBootApplication`クラス、またはマニフェストの`Start-Class`属性 |
| `fabric`, `forge`, `neoforge` | `obfaryn-platform-mc-mod` | `fabric.mod.json`、`META-INF/mods.toml`、`META-INF/neoforge.mods.toml`、またはローダーのエントリーポイントの目印 |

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

依存関係には`obfaryn-platform-springboot`や`obfaryn-platform-mc-mod`も指定でき、`platform`には`"springboot"`、`"fabric"`、`"forge"`、`"neoforge"`、`"auto"`も指定できます。プロバイダーにはプラグインと同じバージョンを使ってください。プロバイダーは難読化の実行中にだけ読み込まれ、アプリケーションにも出力JARにも追加されません。どのプロバイダーが見えているかは`./gradlew listObfarynExtensions`で確認できます。

### CLI {/* #cli */}

プロバイダーのJARを（たとえばMaven Centralから）ダウンロードし、`--extension`で渡します。

```bash
obfaryn input.jar --extension obfaryn-platform-paper-<version>.jar --platform paper
obfaryn list-extensions --extension obfaryn-platform-paper-<version>.jar
```

公開されているプラットフォームJARには必要な`obfaryn-platform-kit`のコードが含まれているため、選んだプラットフォームのJARだけで足ります。

追加のプロバイダーは`--also-platform ID`（Gradle: `additionalPlatforms`）で組み合わせられます。追加のプラットフォームは`auto`ではなく、明示的に名前で指定する必要があります。プロバイダー固有の設定は`--platform-option KEY=VALUE`（Gradle: `platformOptions`）で渡します。

### Paper {/* #paper */}

Paperプロバイダーは、`plugin.yml` / `paper-plugin.yml`の`main`、`bootstrapper`、`loader`の項目をエントリーポイントとして読み取り、これらの記述ファイルを変更せずに保持します。ライフサイクルのコールバック、`@EventHandler`メソッド、`Runnable`/`BukkitRunnable.run()`、およびJAR内でそれらから呼ばれるメソッドを仮想化の対象外にします。`tick`のようなメソッド名から性能上の重要性を推測することはありません。そのほかの頻繁に呼ばれるメソッドには`@HotPath`を付けてください。

仮想化を使わないPaperのfat JAR向けの出発点です。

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

`@Virtualize`や明示的なセレクターがなければ、この設定では何も仮想化されません。軽量な配置ではなくキー付きディスパッチを使うには`lightweightControlFlow = false`にします（実行時コストが増えます）。

Paperの自動除外は、パターンによる仮想化の選択にも適用されます。明示的な`@Virtualize`アノテーションはこれより優先されます。`platformOptions["virtualization-protect-hot-paths"] = "false"`（CLI: `--platform-option virtualization-protect-hot-paths=false`）を指定すると、パターンによる選択に対するライフサイクル・イベント・スケジューラーの自動除外が無効になります。これによりtickのコストが大幅に増えることがあります。

**`@PaperCache`。** Paperプロバイダーは、クラスごとの遅延キャッシュを埋め込むこともできます。引数なしのpublicコンストラクターを持つpublicな`Supplier<T>`実装に`@PaperCache`を付け、Paperプロバイダーをコンパイル時のみの依存関係に追加し、`PaperCaches.get(MyFactory.class)`を呼び出します。`PaperCaches.invalidate(…)`で再計算させられます。難読化時にアノテーションは取り除かれ、キャッシュ用のクラスが出力JARに追加されるため、実行時にObfarynのものは何も必要ありません。キャッシュはファクトリークラスごと（クラスローダーごと）に1つの値を保持し、`null`もキャッシュし、例外の後は再試行します。不変の共有データ向けの機能であり、Bukkit APIの初期化をメインスレッドへ移すものではありません。

### Spring Boot {/* #spring-boot */}

Spring Bootプロバイダーは、クラスパス上にSpringのJARを必要としません。`@Scheduled`、`@EventListener`、`@Async`メソッド、アプリケーションの`main`メソッド、およびそれらから呼ばれるものを仮想化の対象外にします。`@ConfigurationProperties`を付けた型は、外部のプロパティキーが引き続きバインドされるよう、クラス名とpublicメンバー名を保持します。このアノテーションを付けたファクトリーメソッドでは、メソッド名と戻り値の型のpublicな契約が保持されます。

Spring Bootの実行可能JARの入れ子構造（`BOOT-INF/classes`と`BOOT-INF/lib`）は展開しません。通常の（fatでない）JARまたは展開済みのクラスを難読化し、その後で再パッケージしてください。

### Fabric・Forge・NeoForge {/* #fabric-forge-and-neoforge */}

`obfaryn-platform-mc-mod`アーティファクトには3つのプロバイダーが含まれます。いずれもModとエントリーポイントのクラス名、ローダーのリソースをそのまま保持します。ForgeとNeoForgeは、さらに`@SubscribeEvent`ハンドラーとそこから呼ばれるものを通常のバイトコードのまま保持します。Fabricはコールバックをラムダで登録するため、アノテーションに基づく除外を宣言しません。プロジェクトのテストは、すべてのModやローダーのバージョンとの互換性を保証するものではありません。

## マルチモジュールビルド {/* #multi-module-builds */}

内部API、その実装、アプリケーションが別々のJARになっている場合、1つずつ難読化するとその間の参照が壊れます。**アーティファクト横断の組み立て**（実験的）は、複数のJARを1つの命名空間で難読化し、入力ごとに1つの出力JARと、1つのマッピングを書き出します。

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

`./gradlew obfuscateAssembly`を実行します。各サブプロジェクトは引き続き自身の`obfaryn { }`ブロックで本体パスを設定し、リネームはプログラム全体で一度だけ決まります。マッピングの既定は`build/obfaryn/assembly.mapping.txt`です。

```bash
obfaryn assemble \
  -a api=api.jar \
  -a impl=impl.jar \
  -a app=app.jar=build/app-obf.jar \
  --artifact-args app=app.args \
  --seed 7 \
  --mapping build/assembly.mapping.txt
```

制限: アーティファクト間で重複するクラス名は拒否されます。アーティファクトごとの呼び出しの間接化、プリリンク、整合性保護は拒否されます。複数のJARの書き出しは1つのトランザクションではないため、失敗すると一部の出力だけが書き出された状態になることがあります。

## 配布済みアーティファクトのマッピングを再利用する {/* #reusing-a-shipped-artifacts-mapping */}

難読化したアーティファクト（たとえば内部API）を先に配布し、利用側を後から別のビルドで難読化する場合は、最初のアーティファクトのマッピングを再適用して、利用側の参照を配布済みの名前に合わせます。

```bash
obfaryn app.jar --output app-obf.jar \
  --application-package app \
  --apply-mapping api.mapping.txt --classpath api-obf.jar
```

Gradleでは`appliedMappings = listOf("api.mapping.txt")`を設定し、難読化済みの依存関係をクラスパスに置いたままにします。Obfarynは、適用するマッピングと入力の両方に現れるクラス、互いに矛盾するマッピング、クラスパス上のアーティファクトが生成元と異なるマッピングを拒否します。

## Kotlin/JVM API {/* #kotlinjvm-api */}

`obfaryn-standard`でエンジンを組み込みます。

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

`Obfuscator`、`ObfuscationConfig`、`ObfuscationResult`が、組み込み用の安定した公開面です。`ObfuscationConfig.lightweight()`は、リネームとメタデータの整理を残したまま、文字列と数値の変換を無効にします。Obfarynのモジュールはすべて同じバージョンにそろえてください。1.2.0のアップグレードノートには、その変更をまたいで`ObfuscationConfig`のコンストラクターのバイナリ互換性は保証されないと記載されています。アップグレード時は組み込み側のコードを再コンパイルしてください。

すべてのパラメーターは<ApiReferenceLink>APIリファレンス</ApiReferenceLink>を参照してください。

## パイプラインのカスタマイズ {/* #customizing-the-pipeline */}

Gradleでは`pipeline { }`ブロックでパスを追加・置き換え・無効化できます。このブロックは実行ごとに新しいレジストリに対して実行されるため、状態を持つTransformerはブロックの中で生成してください。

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

`replace`で置き換えるパスは同じIDを保つ必要があります。APIでは、`Obfuscator(config, pipelineConfigurers = listOf(…))`に渡す`PipelineConfigurer`が同じ役割を持ちます。IDの重複、存在しないIDの置き換え・削除、`requires`の依存先の欠落、依存関係の循環は、どのパスも実行される前にエラーになります。パスは、まず依存関係、次に`order`、最後にIDの順で並びます。

### 拡張をJARとして配布する {/* #distributing-an-extension-as-a-jar */}

`PipelineConfigurer`は、自分のランチャーかGradleビルドスクリプトの中でしか機能しません。再利用できる拡張を配布するには、`TransformationPackageProvider`を実装し、`META-INF/services/com.peco2282.obfaryn.api.assembly.TransformationPackageProvider`に登録します。インストールしたパッケージが暗黙に実行されることはありません。IDを指定して選択します。CLIでは`--package ID`（`--extension JAR`と併用）、Gradleでは`packageIds`（JARは`obfarynPlatform`に追加）を使います。

独自のフレームワーク連携は、`obfaryn-api`の`PlatformProvider`と`Platform`を実装し、`META-INF/services/com.peco2282.obfaryn.api.PlatformProvider`に登録します。プロバイダーの`detect`、`entrypoints`、`configure`メソッドが、検出、エントリーポイント、保持ルールや仮想化のルールを提供します。

拡張は`obfaryn-api`だけに依存してコンパイルできます。Obfarynリポジトリには、実行可能な[API専用の拡張例](https://github.com/Obfaryn/Obfaryn/tree/main/examples/custom-extension)と、手順を追った[API開発ガイド](https://github.com/Obfaryn/Obfaryn/blob/main/obfaryn-api/README.md)があります。

### 独自の数値・文字列アルゴリズム {/* #custom-number-and-string-algorithms */}

- `NumberObfuscationStrategy`は式を生成します（`generateInt`、`generateLong`。`float`/`double`は既定でビット列の変換を使います）。定数を対象外にするには`null`を返します。
- `NumberObfuscationSelector`は、どの箇所を変換するかを決めます。たとえば`DefaultNumberObfuscationSelector() and NumberObfuscationSelector.probability(0.75)`のように組み合わせられます。
- `StringEncryptionCodec`は、`encrypt(value, key)`と、実行時のデコーダーを生成する`generateDecryptor(owner, method)`を組にしたものです。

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

生成されるコードが参照できるのは、出力の実行環境に存在するクラスだけです。コーデックや戦略のクラスは自動では同梱されません。変種を増やすだけで解析への耐性が強くなる保証はありません。

## ビルドとCI向けのツール {/* #build-and-ci-tooling */}

| コマンド | 用途 |
| --- | --- |
| `obfaryn diagnose --transformation-report FILE [--mapping FILE] [--jar FILE] TARGET` | クラスやメソッドにどのパスがどう作用したか、その理由を説明します。名前は元の名前でも難読化後の名前でも指定できます。`--jar`はマッピングの由来を出力と照合します。 |
| `obfaryn abi-diff --old OLD.jar NEW.jar` | 前回の出力に対してコンパイルされた利用側が失うpublic・protectedメンバーを報告します。互換性が壊れていれば0以外の終了コードで終わります。 |
| `obfaryn deobfuscate-stacktrace --mapping FILE STACKTRACE` | スタックトレースの名前を復元します。 |
| `obfaryn list-extensions [--extension JAR]` | 見えているプラットフォームプロバイダーとパッケージプロバイダーを一覧表示します。 |
| `obfaryn list-presets [--preset-dir DIR]` | 名前付きプリセットを一覧表示します。 |

`diagnose`と`abi-diff`はCLIのバージョン1.3.0以降で使えます。どちらも`--json`を受け付けます。
