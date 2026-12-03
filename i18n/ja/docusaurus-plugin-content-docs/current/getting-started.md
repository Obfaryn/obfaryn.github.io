---
id: getting-started
title: はじめに
description: Obfarynでできること・できないことと、最初のJARを難読化する手順。
---

Obfarynは、ASMベースのKotlin/JVM・Java JAR難読化ツールです。コンパイル済みのJARを読み込み、変換後のJARをその隣に書き出します。あわせて、リネーム内容を記録したマッピングファイルも出力します。Gradleプラグイン、コマンドライン、Kotlin/JVM APIのいずれからでも実行できます。

:::warning[難読化でできること・できないこと]

難読化はコードの表現を変えますが、信頼境界にはなりません。デコーダー、鍵、実行時の補助要素は出力JARに含まれて配布されるため、十分な意志と労力があれば動作を復元できます。秘密情報や認可判断を配布するコードに置かないでください。

まず既定のプロファイルで始め、変換後のJARをテストし、コストの高い保護は必要なメソッドだけに有効化してください。

:::

## 既定のプロファイルで行われること {/* #what-the-default-profile-does */}

設定を何も書かない場合、Obfarynは保護レベル`standard`とプラットフォームの自動検出（`auto`）を使います。この既定では次の処理を行います。

- 適用可能な文字列リテラルを暗号化し、適用可能な数値定数を難読化する
- 適用可能な`static final` / `const val`定数フィールドをクラス初期化へ移し、リテラル変換の対象にする
- 安全にリネームできるクラス・メソッド・フィールドをリネームする
- デバッグ情報（行番号、ソース名、ローカル変数名）とメソッドのパラメーター名を削除する
- Kotlinメタデータを保持し、リネームに合わせて整合的に書き換える（`auto`モード）

制御フロー、呼び出しの間接化、整数式の書き換え、メソッド仮想化、整合性チェックは、有効化しない限り**無効**です。それぞれの詳細は[難読化Transformer](./transformers.md)を参照してください。

## 実行方法を選ぶ {/* #choose-how-to-run-it */}

| 目的 | 使うもの | 入口 |
| --- | --- | --- |
| Gradleビルドで生成されるJARを保護する | Gradleプラグイン`com.peco2282.obfaryn` | [Gradleクイックスタート](#gradle-quick-start) |
| 既存のJARをターミナルやスクリプトから保護する | `obfaryn` CLI | [CLIクイックスタート](#cli-quick-start) |
| 独自のツールにエンジンを組み込む | `obfaryn-standard`（Kotlin/JVM API） | [連携](./integration.md#kotlinjvm-api) |

## Gradleクイックスタート {/* #gradle-quick-start */}

1. `settings.gradle.kts`でプラグインを解決できるようにします。

   ```kotlin title="settings.gradle.kts"
   pluginManagement {
     repositories {
       gradlePluginPortal()
       mavenCentral()
     }
   }
   ```

2. JavaまたはKotlin/JVMのプロジェクトにプラグインを適用します。`<version>`は[Maven Central](https://central.sonatype.com/namespace/com.peco2282.obfaryn)に掲載されている最新バージョンに置き換えてください。

   ```kotlin title="build.gradle.kts"
   plugins {
     java
     id("com.peco2282.obfaryn") version "<version>"
   }
   ```

3. タスクを実行します。

   ```bash
   ./gradlew obfuscateJar
   ```

出力は`build/libs/<name>-obfuscated.jar`で、その隣に`<name>-obfuscated.mapping.txt`が作られます。既定の設定で使う場合、`obfaryn { }`ブロックは不要です。

## CLIクイックスタート {/* #cli-quick-start */}

1. GitHub ReleasesからCLIをインストールします（Windowsや手動インストールは[インストール](./installation.md#command-line-tool)を参照）。

   ```bash
   curl -fsSL https://raw.githubusercontent.com/Obfaryn/Obfaryn/main/scripts/install.sh | bash
   ```

2. JARを難読化します。

   ```bash
   obfaryn input.jar
   ```

CLIはGradleプラグインと同じ`standard`の既定値を使い、入力の隣に`input-obfuscated.jar`と`input-obfuscated.mapping.txt`を書き出します。別の出力先を指定するには`-o`を使います。

## 結果を確認する {/* #check-the-result */}

JARが読み込めることは、同じように動作することの証明にはなりません。難読化したJARを配布する前に、次を行ってください。

1. アプリケーションまたはそのテストを**出力**JARに対して実行する。
2. `--verify-output`（CLI）または`verifyOutput = true`（Gradle）を指定し、出力されたクラスをASMの`CheckClassAdapter`で検証する。
3. 階層解析とフレーム解析が外部の型を解決できるよう、依存JARを指定する（`--classpath`。Gradleではプラグインがプロジェクトのクラスパスを自動で追加します）。
4. マッピングファイルと各種レポートは公開しない。これらには元の名前が含まれます。公開するのは出力JARだけにしてください。

難読化されたJARのスタックトレースを元の名前に戻すには、次のようにします。

```bash
obfaryn deobfuscate-stacktrace --mapping input-obfuscated.mapping.txt stacktrace.txt
```

クラス名と、曖昧さのないメソッド名は復元できます。削除された行番号は復元できません。

## 次のステップ {/* #next-steps */}

- [インストール](./installation.md): 要件、すべてのインストール方法、公開モジュール。
- [設定](./configuration.md): Gradle DSL、CLIオプション、保持ルール。
- [連携](./integration.md): Paper、Spring Boot、Minecraft Modローダー、マルチモジュールビルド、API。
- <ApiReferenceLink>APIリファレンス</ApiReferenceLink>: すべての公開型のKDoc。Obfarynリポジトリから公開されています。
