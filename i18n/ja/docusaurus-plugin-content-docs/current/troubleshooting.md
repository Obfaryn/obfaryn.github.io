---
id: troubleshooting
title: トラブルシューティング
description: よくあるエラーと警告、その原因と解決方法。
---

Obfarynは出力を書き出す前に設定と入力を検証するため、ほとんどの問題は原因を示すエラーメッセージとして現れます。CLIでは`--stacktrace`を付けると、1行のエラーではなく原因の連鎖全体が表示されます。

## 設定エラー {/* #configuration-errors */}

### "Strong protection, call indirection and integer arithmetic require an application package or a platform/manifest entrypoint" {/* #missing-application-packages */}

これらの機能は自分のコードだけを変換するため、Obfarynがその場所を知っている必要があります。アプリケーションパッケージを追加してください。

```kotlin
obfaryn {
  applicationPackages = listOf("com.example.myapp")
}
```

CLIでは`--application-package com.example.myapp`です。または、エントリーポイントを報告するプロバイダーを持つプラットフォームを選ぶか、JARのマニフェストでエントリーポイントを宣言します。

### "targetPackage is only used with flattenPackages = true" {/* #target-package-without-flattening */}

`targetPackage` / `--target-package`は、パッケージのフラット化が有効なときだけ意味を持ちます。`flattenPackages = true`（`--flatten-packages`）を追加するか、ターゲットパッケージを削除してください。

### "prelinkCalls requires callIndirection" {/* #prelink-requires-call-indirection */}

`prelink`とあわせて呼び出しの間接化（`calls { enabled = true }`または`--call-indirection`）を有効にしてください。

### "Both integrityPrivateKey and integrityPublicKey are required" {/* #integrity-keys-required */}

整合性保護には両方の鍵が必要です。受け付ける鍵の形式は[整合性保護](./transformers.md#integrity-protection)を参照してください。

### "Input JAR, output JAR and mapping must use different paths"などのパスの衝突 {/* #path-collisions */}

入力・出力・マッピング・レポートのパスは、すべて別のファイルである必要があります。互いへのハードリンクやシンボリックリンクになっているパスも、何かを書き込む前に拒否されます。出力またはマッピングの場所を変えてください。

### プリセットが見つからない {/* #unknown-preset */}

`--preset NAME`は、`--preset-dir`のディレクトリ、`.obfaryn/presets/`、`~/.obfaryn/presets/`の順に`NAME.args`を探します。見つかるプリセットは`obfaryn list-presets`で確認できます。名前に使えるのは英字、数字、`-`、`_`、`.`だけです。

## クラスパスとフレームのエラー {/* #classpath-and-frame-errors */}

### "Cannot resolve class hierarchy for … ; add its dependency with --classpath" {/* #cannot-resolve-class-hierarchy */}

Obfarynは、階層解析とフレームの再計算のためにJARが参照するクラスを必要とし、推測せずにエラーにします。足りない依存JARまたはディレクトリを`--classpath`（複数指定可）で追加してください。Gradleではプラグインが`runtimeClasspath`と`compileClasspath`をすでに追加しています。それ以外は`classpath = listOf(…)`で追加します。

フレームの再計算は制御フローと仮想化で強制されるため、このエラーは`protection = "strong"`や`@Virtualize`を有効にした後によく現れます。

### 出力の検証に失敗する {/* #output-verification-fails */}

`verifyOutput` / `--verify-output`は、出力されたクラスをASMで検査します。失敗の原因は2種類あります。依存関係がクラスパスにないために型を解決できない場合と、パスが不正なバイトコードを出力した場合です。前者は足りない依存関係を追加してください。後者で独自のTransformerやパッケージを使っている場合は、それらを無効にして原因のパスを特定し、メソッドごとの変換レポートと`obfaryn diagnose`で何が変わったかを確認してください。

## Kotlin {/* #kotlin */}

### "Cannot safely rewrite Kotlin metadata in …" {/* #kotlin-metadata-rewrite */}

JARに、安全に書き換えられないKotlinメタデータが含まれています。Obfarynは整合しないメタデータを生成せず、拒否します。対応する形式は`kotlin-metadata-jvm`の`readStrict`に従い、メタデータバージョン1.1以降です。未知の形式や、内容を解釈できないコンパイラープラグインのペイロードは拒否されます。示されたクラスをどのコンパイラーまたはコンパイラープラグインが生成したかを確認してください。解決しない場合は、クラス名と使用したKotlinのバージョンを添えてIssueを作成してください。

### Kotlinのリフレクションやシリアライズが動かない {/* #kotlin-reflection-or-serialization-breaks */}

`kotlinMetadataMode`は`auto`または`preserve`のままにしてください。`strip`はKotlinリフレクションや`kotlinx.serialization`を壊すことがあります。リネームされたクラスを元の宣言名で参照する`kotlin-reflect`のコードには保持ルールが必要です。

## 難読化したJARの実行時の問題 {/* #runtime-problems-in-the-obfuscated-jar */}

### `ClassNotFoundException`、`NoSuchMethodException`、`NoSuchFieldException` {/* #missing-class-or-member */}

リネームされた名前を何かが参照しています。計算した文字列によるリフレクション、設定ファイル、名前でクラスを読み込むフレームワーク、別に難読化された別のJARなどです。

1. 難読化時に表示された警告を確認します。対象を静的に解決できないリフレクション呼び出しはそこに報告されます。
2. それらの宣言に保持ルール（`keep` / `--keep`）または`@KeepName`を追加します。
3. フレームワーク向けのプラットフォームプロバイダーを使い、その規約が自動で保持されるようにします。
4. 別々に難読化したアーティファクトには、[アーティファクト横断の組み立て](./integration.md#multi-module-builds)を使うか、[配布済みのマッピングを適用](./integration.md#reusing-a-shipped-artifacts-mapping)します。

### JSONのフィールド名が変わる {/* #json-fields-have-different-names */}

GsonやJacksonのようなリフレクションベースのシリアライザーは、実行時にフィールド名を読み取ります。フィールドに`@SerializedName`や`@JsonProperty`を付けるか、DTOのフィールド名を保持してください。プロジェクトのテストでは、`kotlinx.serialization`は保持ルールなしの完全なリネームでも動作しています。生成されるシリアライザーが名前ではなくメンバーを直接呼び出すためです。

### `ServiceLoader`のプロバイダークラスがリネームされない {/* #a-serviceloader-provider-class-is-not-renamed */}

Obfarynは、`ServiceLoader`が見つけられるよう、`META-INF/services`に登録されたクラスを保持します。1.3.0以降は警告も表示され、そこにリソースとクラスが示されます。そのクラスをリネームさせるには、そのリソースを除外してください（`excludeResources` / `--exclude-resource`）。

### 起動時に`SecurityException`が発生する {/* #securityexception-at-startup */}

整合性チェックが、署名済みの一覧と異なるエントリーを持つJARを検出しました。Obfarynの後に何らかのツール（shader、署名ツール、再パッケージの工程など）がJARを変更すると起こります。整合性保護は最後の工程で適用し、封印したJARを再処理しないでください。

### アプリケーションが遅くなる {/* #the-application-is-slower */}

- メソッドが仮想化されていないか確認します（CLI出力の`Methods virtualized`、または仮想化レポート）。頻繁に呼ばれるメソッドからは`@Virtualize`を外すか、`@HotPath`を付けてください。
- 速度が重要なコードには`dispatch`より`controlFlow { mode = "light" }`を使うか、ルールで特定のメソッドの制御フローを無効にします。
- 構造上限でコードの増加を抑え、代表的なワークロードで測定してください。

### スタックトレースに行番号がない {/* #stack-traces-have-no-line-numbers */}

デバッグ情報は既定で削除されます。マッピングと`obfaryn deobfuscate-stacktrace`を使えば、クラス名とメソッド名を復元できます。行番号は復元できません。必要な場合は`stripDebugInfo = false`（`--keep-debug-info`）を設定してください。

## 仮想化 {/* #virtualization */}

### "Cannot virtualize …: …" {/* #cannot-virtualize */}

`strict`モード（既定）では、仮想化できないメソッドを選ぶと、変換前に理由付きでエラーになります。選択を外すか、そのメソッドに`@NoVirtualize`を付けるか、`mode = "eligible"`（`--virtualization-mode eligible`）を使って未対応のメソッドを警告付きで通常のバイトコードのまま残してください。すべての理由は`--virtualization-analyze-only --virtualization-report FILE`で確認できます。

### 何も仮想化されない {/* #nothing-is-virtualized */}

仮想化は`protection = "strong"`でも自動では行われません。`@Virtualize`またはメソッドのパターンで選んでください。仮想化されたメソッドが0件でも正常な結果です。

## Gradle {/* #gradle */}

### `obfuscateJar`タスクがない {/* #obfuscatejar-task-is-missing */}

このタスクは、`java`プラグインを（直接またはKotlin/JVMプラグイン経由で）適用し、`jar`または`shadowJar`タスクを持つプロジェクトにだけ登録されます。

### プラットフォームプロバイダーが検出されない {/* #a-platform-provider-is-not-detected */}

プロバイダーのアーティファクトを（`implementation`ではなく）`obfarynPlatform`構成に追加し、`./gradlew listObfarynExtensions`で見えていることを確認してください。CLIでは、プロバイダーのJARを`--extension`で渡し、`obfaryn list-extensions --extension JAR`で確認します。

## サポートを受ける {/* #getting-help */}

[GitHub Issues](https://github.com/Obfaryn/Obfaryn/issues)で検索するか、Issueを作成してください。Obfarynのバージョン（`obfaryn --version`）、設定、`--stacktrace`付きの完全なエラー、可能なら問題を再現する小さなJARを含めてください。マッピング、レポート、機密コードを含むJARは添付しないでください。セキュリティ上の脆弱性は、[セキュリティポリシー](https://github.com/Obfaryn/.github/blob/main/SECURITY.md)に従って非公開で報告してください。
