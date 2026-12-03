---
id: installation
title: インストール
description: ObfarynのGradleプラグイン、コマンドラインツール、ライブラリの要件とインストール方法。
---

Obfarynは2つの方法で配布されています。

- **Maven Central**（`com.peco2282.obfaryn`）: Gradleプラグイン、ライブラリ、プラットフォームプロバイダー。
- **GitHub Releases**: コマンドラインツール（`obfaryn-<version>.tar.gz`と`obfaryn-<version>.zip`）。

同じバージョン番号でも、GitHub ReleasesとMaven Centralで公開時期が異なる場合があります。プラグインとライブラリは[Maven Central](https://central.sonatype.com/namespace/com.peco2282.obfaryn)、CLIは[GitHub Releases](https://github.com/Obfaryn/Obfaryn/releases)で確認してください。このドキュメントでは、選んだバージョンを`<version>`と表記します。

## 要件 {/* #requirements */}

| コンポーネント | 要件 |
| --- | --- |
| Gradleプラグイン | Gradleビルドの実行にJava 17以降 |
| ライブラリとCLI | Java 8バイトコードにコンパイル済み。Kotlin言語/APIバージョン2.1 |
| `obfaryn-runtime` | Javaのみ、Java 8、外部依存なし |
| Obfarynをソースからビルド | JDK 21 |
| 難読化後の出力 | 入力JARと有効化した変換によって異なる |

## Gradleプラグイン {/* #gradle-plugin */}

プラグインIDは`com.peco2282.obfaryn`です。利用側プロジェクトの`settings.gradle.kts`で、`pluginManagement`に両方のリポジトリを追加します。

```kotlin title="settings.gradle.kts"
pluginManagement {
  repositories {
    gradlePluginPortal()
    mavenCentral()
  }
}
```

`java`プラグインも適用しているプロジェクト（直接、またはKotlin/JVMプラグイン経由）にプラグインを適用します。

```kotlin title="build.gradle.kts"
plugins {
  java
  id("com.peco2282.obfaryn") version "<version>"
}

repositories {
  mavenCentral()
}
```

プラグインは次のタスクを登録します。

| タスク | 用途 |
| --- | --- |
| `obfuscateJar` | `shadowJar`タスクがあればその出力を、なければ`jar`の出力を難読化します。 |
| `obfuscateAssembly` | 複数のサブプロジェクトのJARを1つの命名空間で難読化します（実験的）。[連携](./integration.md#multi-module-builds)を参照。 |
| `listObfarynExtensions` | 難読化せずに、`obfarynPlatform`上のプラットフォームプロバイダーと変換パッケージプロバイダーを一覧表示します。 |

`obfuscateJar`は毎回実行されます。独自の戦略や乱数生成器は、最新判定のためのフィンガープリントを確実に取れないためです。

### 任意の依存関係 {/* #optional-dependencies */}

```kotlin title="build.gradle.kts"
dependencies {
  // Source annotations such as @KeepName, @HotPath and @Virtualize (binary retention, no runtime dependency).
  compileOnly("com.peco2282.obfaryn:obfaryn-annotations:<version>")

  // A platform provider, loaded only while obfuscating. Use the same version as the plugin.
  obfarynPlatform("com.peco2282.obfaryn:obfaryn-platform-paper:<version>")
}
```

`obfaryn-annotations`は`@KeepName`、`@HotPath`、`@Virtualize`などのソースアノテーションを提供します（バイナリ保持で、実行時依存はありません）。プラットフォームプロバイダーは難読化の実行中にだけ読み込まれます。プラグインと同じバージョンを使ってください。

`obfarynPlatform`はプラグインが作成する構成（configuration）です。その内容はアプリケーションのクラスパスにも出力JARにも追加されません。Groovy DSLでは`obfarynPlatform "com.peco2282.obfaryn:obfaryn-platform-paper:<version>"`と書きます。

### 未リリースのチェックアウトを使う {/* #using-an-unreleased-checkout */}

公開済みのバージョンではなく、Obfarynのローカルクローンに対してビルドするには、上記のリポジトリ指定をコンポジットビルドに置き換えます。

```kotlin title="settings.gradle.kts"
pluginManagement { includeBuild("../Obfaryn") }
```

## コマンドラインツール {/* #command-line-tool */}

### インストールスクリプト（LinuxとmacOS） {/* #install-script-linux-and-macos */}

```bash
curl -fsSL https://raw.githubusercontent.com/Obfaryn/Obfaryn/main/scripts/install.sh | bash
```

このスクリプトはリリースのtarballをダウンロードしてインストールし、ランチャーへのリンクを作成します。可能な場合はbash補完スクリプトもインストールします。次の環境変数を参照します。

| 変数 | 既定値 | 意味 |
| --- | --- | --- |
| `OBFARYN_VERSION` | 最新リリース | インストールするバージョン。`v`接頭辞は付けません（例: `1.3.0`）。 |
| `OBFARYN_HOME` | `~/.obfaryn` | インストール先ディレクトリ。 |
| `OBFARYN_BIN_DIR` | `~/.local/bin` | `obfaryn`のシンボリックリンクを置くディレクトリ。 |

:::caution

スクリプトは新しいバージョンを展開する前に`OBFARYN_HOME`を削除します。ほかのファイルを含むディレクトリを指定しないでください。

:::

`OBFARYN_BIN_DIR`が`PATH`に含まれていることを確認してください。

### インストールスクリプト（Windows PowerShell） {/* #install-script-windows-powershell */}

```powershell
iwr https://raw.githubusercontent.com/Obfaryn/Obfaryn/main/scripts/install.ps1 -UseBasicParsing | iex
```

このスクリプトは`%LOCALAPPDATA%\obfaryn`（`OBFARYN_HOME`で変更可能）にインストールし、そのディレクトリにある既存のインストールを置き換えます。また、その`bin`ディレクトリをユーザーの`PATH`に追加します。実行後はターミナルを再起動してください。LinuxやmacOSと同じく、`OBFARYN_VERSION`でバージョンを選べます。

### 手動インストール {/* #manual-installation */}

1. [GitHub Releases](https://github.com/Obfaryn/Obfaryn/releases)から`obfaryn-<version>.tar.gz`または`obfaryn-<version>.zip`をダウンロードします。
2. 任意の場所に展開します。
3. `bin/obfaryn`（Windowsでは`bin\obfaryn.bat`）を実行するか、その`bin`ディレクトリを`PATH`に追加します。

### ソースからビルドする {/* #building-from-source */}

ビルドにはJDK 21が必要です。

```bash
git clone https://github.com/Obfaryn/Obfaryn.git && cd Obfaryn
./gradlew :obfaryn-cli:installDist
./obfaryn-cli/build/install/obfaryn/bin/obfaryn --help
```

Windowsでは`.\gradlew.bat :obfaryn-cli:installDist`と`obfaryn-cli\build\install\obfaryn\bin\obfaryn.bat`を使います。

### インストールを確認する {/* #verify-the-installation */}

```bash
obfaryn --version
obfaryn --help
```

### シェル補完 {/* #shell-completion */}

Linux/macOS用のインストールスクリプトは、bash補完を`${XDG_DATA_HOME:-~/.local/share}/bash-completion/completions/obfaryn`にインストールします。`bash-completion`パッケージがあれば自動で読み込まれます。自分でスクリプトを生成するには次のようにします。

```bash
obfaryn completion bash > obfaryn-completion.bash
source ./obfaryn-completion.bash
```

Zshでは`obfaryn completion zsh`を使います。生成されたスクリプトが`compinit`と`bashcompinit`を初期化します。PowerShell用の補完は提供されていません。CLIを更新したらスクリプトを再生成してください。

## 公開モジュール {/* #published-modules */}

すべてのモジュールはグループID`com.peco2282.obfaryn`を使います。

| アーティファクト | 用途 | 安定性 |
| --- | --- | --- |
| `obfaryn-api` | 拡張向けのプラットフォーム・Transformerインターフェース | 安定した公開面 |
| `obfaryn-annotations` | ソースレベルの変換ポリシー | 安定した公開面 |
| `obfaryn-runtime` | 出力に埋め込まれる任意のJava 8プリリンクAPI | 安定した公開面 |
| `obfaryn-standard` | 標準レシピ、リネーム、仮想化、整合性、`Obfuscator`ファサード | `Obfuscator`、`ObfuscationConfig`、`ObfuscationResult`は安定 |
| `obfaryn-core` | アーカイブエンジン、組み立て、上限、検証 | 内部 |
| `obfaryn-transformer` | 標準の文字列・数値・制御フロー・メタデータTransformer | 内部 |
| `obfaryn-gradle-plugin` | Gradle連携（プラグインID`com.peco2282.obfaryn`） | DSLは安定 |
| `obfaryn-platform-kit` | `Platform`実装用の補助機能 | 安定した公開面 |
| `obfaryn-platform-paper` | Paperプラットフォームプロバイダー | プロバイダー契約 |
| `obfaryn-platform-springboot` | Spring Bootプラットフォームプロバイダー | プロバイダー契約 |
| `obfaryn-platform-mc-mod` | Fabric・Forge・NeoForgeプラットフォームプロバイダー | 安定性ポリシーに記載なし |

CLIフラグ、Gradle DSL、`obfaryn-api`の拡張インターフェース、アノテーションは、1.0.0以降プロジェクトのAPI安定性ポリシーの対象です。明示的に実験的と示されたもの、または`@VirtualizeOptIn`によるオプトインが必要なもの（パターンによる仮想化）は、その表示が外れるまで対象外です。内部モジュール、人が読むためのCLI出力、調整用定数の既定値、性能特性も対象外です。

すべての公開型のKotlin/JVM APIは<ApiReferenceLink>APIリファレンス</ApiReferenceLink>に記載されています。
