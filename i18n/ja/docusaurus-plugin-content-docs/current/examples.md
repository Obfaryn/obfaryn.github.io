---
id: examples
title: 使用例
description: よくある作業向けの、そのまま使えるObfarynの設定例。
---

いずれの例も出発点です。パッケージ名は自分のものに、`<version>`は使用するバージョンに置き換え、配布前に出力JARをテストしてください。

## ライブラリの公開APIを保持する {/* #keep-a-librarys-public-api */}

ライブラリは難読化しないコードから呼び出されるため、公開名を安定させる必要があります。APIのパッケージを保持し、それ以外をリネームの対象にします。

```kotlin title="build.gradle.kts"
obfaryn {
  applicationPackages = listOf("com.example.lib")
  keep = listOf("com.example.lib.api.**")
  verifyOutput = true
}
```

利用側がコンパイル時に参照する定数フィールドも保持してください。抽出されるとコンパイル時定数ではなくなるためです。リリース後は、次のビルドを前回の出力と比較します。

```bash
obfaryn abi-diff --old build/previous/lib-obfuscated.jar build/libs/lib-obfuscated.jar
```

## 再現可能なstrong保護 {/* #reproducible-strong-protection */}

```kotlin title="build.gradle.kts"
obfaryn {
  seed = 123L
  protection = "strong"
  applicationPackages = listOf("com.example.myapp")
  keep = listOf("com.example.myapp.PublicApi")
}
```

CLIで同じことを行う場合:

```bash
obfaryn input.jar -o output.jar --seed 123 --protection strong \
  --application-package com.example.myapp --keep com.example.myapp.PublicApi \
  --classpath libs/dependency.jar
```

strong保護では出力の隣に`output.virtualization.json`が書き出されます。マッピングと同じく元の名前を含むため、配布しないでください。

## アノテーションでメソッドごとに保護を選ぶ {/* #choose-protection-per-method-with-annotations */}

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

`@HotPath`は毎tick呼ばれるメソッドを通常のJVMバイトコードのまま残し、`@Virtualize`は呼び出し頻度が低く重要なロジックを選び、`@RenameOnly`は本体を変えずにリネームし、`@NoObfuscation`は名前と本体の両方を保持します。`@Virtualize`は実行時コストが大きい点に注意してください。[メソッド仮想化](./transformers.md#method-virtualization)を参照。

## 仮想化なしで軽量な制御フローと呼び出しの間接化を使う {/* #light-control-flow-and-call-indirection-without-virtualization */}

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

## 頻繁に呼ばれるメソッドを一部の機能から除外する {/* #exclude-one-hot-method-from-selected-features */}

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

正規表現はシェルに解釈されないよう引用符で囲んでください。メソッドのパターンにはJVM内部名（`/`区切り）を、アプリケーションパッケージにはドット区切りの名前（`.`）を使います。

## JARを書き出さずにプレビューする {/* #preview-without-writing-a-jar */}

```bash
obfaryn input.jar --dry-run
```

`--dry-run`はメモリ上で変換し、出力JARもマッピングも書き出さずに、予定されている件数とリネームを表示します。

仮想化できるメソッドを確認するには、次のようにします。

```bash
obfaryn input.jar --virtualize-method 'com/example/.*' \
  --virtualization-analyze-only --virtualization-report virtualization.json
```

## CI用に要約レポートを残す {/* #keep-a-summary-report-for-ci */}

```bash
obfaryn input.jar -o build/output.jar \
  --report build/obfaryn-summary.json \
  --transformation-report build/obfaryn-methods.json \
  --verify-output
```

`--report`は件数と警告を、`--transformation-report`はメソッドごとの判定を書き出します。どちらも公開するJARとは別の、非公開のビルド成果物として保管してください。

あるクラスが変換された（またはされなかった）理由を調べるには、次のようにします。

```bash
obfaryn diagnose --transformation-report build/obfaryn-methods.json \
  --mapping build/output.mapping.txt --jar build/output.jar com.example.Physics
```

## 長いコマンドラインを再利用する {/* #reuse-a-long-command-line */}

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

これを（`obfaryn`を実行するディレクトリからの相対パスで）`.obfaryn/presets/release.args`として保存すると、代わりに`--preset release`で使えます。

## スタックトレースの名前を復元する {/* #restore-names-in-a-stack-trace */}

```bash
obfaryn deobfuscate-stacktrace --mapping app-obfuscated.mapping.txt crash.txt
```

リリースしたビルドのマッピングはすべて保管してください。マッピングと出力は対になっています。別の実行のマッピングはその出力を表していません。

## 整合性保護 {/* #integrity-protection */}

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out private.pem
openssl pkey -in private.pem -pubout -out public.pem
obfaryn input.jar -o output.jar \
  --integrity-private-key private.pem --integrity-public-key public.pem
```

これはJARを変更する最後の工程として実行してください。検査で検出できること・できないことは[整合性保護](./transformers.md#integrity-protection)を参照してください。

## その他の例 {/* #more-examples */}

- [連携](./integration.md): Paper、Spring Boot、Minecraft Modローダー、マルチモジュールビルド、API。
- Obfarynリポジトリの[独自拡張の例](https://github.com/Obfaryn/Obfaryn/tree/main/examples/custom-extension)。
