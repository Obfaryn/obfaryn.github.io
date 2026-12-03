---
id: transformers
title: 難読化Transformer
description: 各標準変換の内容、有効化の方法、コスト、保護の限界。
---

Obfarynは、入力JAR内のクラスに対してパス（Transformer）のパイプラインを実行します。標準のパスにはそれぞれ固定のIDがあり、置き換えや無効化に使います（[パイプラインのカスタマイズ](./integration.md#customizing-the-pipeline)を参照）。

| パスID | 変換 | 既定で有効 |
| --- | --- | --- |
| `rename` | クラス・メソッド・フィールド・パッケージのリネーム | はい |
| `string-encryption` | 文字列リテラルの暗号化 | はい |
| `number-obfuscation` | 数値定数の難読化 | はい |
| `constant-fields` | リテラル変換のための定数フィールドの抽出 | はい（リテラル変換とあわせて） |
| `control-flow` | ブロック配置の変更またはキー付きディスパッチ | `protection = "strong"`または明示指定時 |
| `call-indirection` | `invokedynamic`による呼び出しの間接化 | いいえ |
| `prelink-runtime` | 明示的で範囲を限定した呼び出し準備API | いいえ |
| `integer-arithmetic` | 整数式の書き換え | いいえ |
| `virtualization` | メソッド仮想化 | いいえ。明示的な選択が必要 |

デバッグ情報・メタデータの削除と整合性保護は別に設定します。このページの最後で説明します。

:::info[これらのパスが提供する保護について]

以下の変換はいずれも表現を変えるだけです。デコーダー、鍵、実行時の補助要素、インタープリターは出力JARに埋め込まれます。バイトコードが妥当であることや、デコンパイラーが出力の処理に失敗することは、解析への耐性も動作の等価性も証明しません。変換後のJARをテストし、代表的なワークロードで性能を測定してください。

:::

## リネーム {/* #renaming */}

`rename`はクラス・メソッド・フィールドに短い名前を付け、クラスを1つのパッケージへ移すこともできます（`flattenPackages`と`targetPackage`）。仮想メソッドは、JAR内のオーバーライドファミリーと一緒にリネームされます。保持されたKotlinメタデータ、Kotlinモジュールマップ、（パッケージのフラット化時の）`module-info.class`の`exports`/`opens`エントリーも、それに合わせて書き換えられます。

リネーム処理は、安全に変更できない名前を保持します。[設定 → リネーム](./configuration.md#renaming)を参照してください。マッピングファイルにはすべてのリネームが記録されます。別に難読化したアーティファクトのマッピングを再適用する方法は[連携](./integration.md#reusing-a-shipped-artifacts-mapping)で説明します。

## 文字列の暗号化 {/* #string-encryption */}

`string-encryption`は、適用可能な文字列リテラルをエンコード済みのペイロードに置き換え、クラスごとのデコーダーを出力に生成します。

- 既定のコーデック`RollingStringEncryptionCodec`は、キー付きの状態更新と暗号文フィードバックでUTF-16コード単位をマスクします。互換性のために`XorStringEncryptionCodec`も利用できます。
- デコードした文字列はクラスごとのスロットに遅延キャッシュされ、internされるため、リテラルの同一性が保たれます。同時に初回読み取りが起きると、複数回デコードされることがあります。
- 大きすぎるペイロードは、定数プールに格納できる大きさに分割されます。

これは難読化であり、暗号学的な秘匿ではありません。デコーダーと鍵は出力に含まれ、デコードされた文字列は初回使用後もメモリ上から参照可能なままです。認証情報を隠す目的には使わないでください。

## 数値の難読化 {/* #number-obfuscation */}

`number-obfuscation`は、適用可能な数値定数を、同じJVM値を計算する式に置き換えます。`float`と`double`の値はビット列の変換を通じて生成され、符号付きゼロとNaNのペイロードが保たれます。既定のセレクターは-1から1までの`int`/`long`定数を対象外にします。独自の戦略とセレクターは[連携](./integration.md#custom-number-and-string-algorithms)で説明します。

## 定数フィールド {/* #constant-fields */}

`constant-fields`は、アプリケーションパッケージ内にある適用可能な`static final`およびKotlinの`const val`の文字列・数値フィールドを、`ConstantValue`属性からクラス初期化へ移し、リテラル変換の対象にします。

- このフィールドはJavaのコンパイル時定数ではなくなります。外部APIの一部である定数は保持してください。
- 明示的に保持したフィールドは対象外です。
- `Object`以外のスーパークラスを持つクラス、またはインターフェースを持つクラスは、`ConstantValue`属性を保持します。スーパー型の初期化が、そのクラスの初期化子より前にクラスへ再入する可能性があるためです。レポートではこれらを`initializationSkippedClasses`として数えます。

型ごとに抽出を無効にするには、`string { }`または`number { }`ブロックで`includeConstantFields = false`を指定するか、`--no-string-constant-fields` / `--no-number-constant-fields`を使います。

## 制御フロー {/* #control-flow */}

`control-flow`はモードで制御します。モードは`controlFlow { mode = "…" }`または`--control-flow-mode`で選びます。

| モード | 動作 |
| --- | --- |
| `none` | `strong`でも、メソッド単位の要求があっても、パス自体を取り除きます。 |
| `light` | JVMの直接分岐でつながった基本ブロックを並べ替えます。条件とオペランドスタックの受け渡しは変更せず、インタープリター、ボクシング、補助メソッド呼び出し、状態ディスパッチは追加しません。 |
| `dispatch` | 適用可能なメソッドをキー付きのswitchディスパッチに書き換えます。各遷移は現在の状態から次の状態を導き、変換したブロック内の数値ペイロードはその状態を使ってデコードされます。フラット化できないメソッドは`light`の配置にフォールバックします。 |
| `inherit`（既定） | 従来のフラグを使います。`lightweightControlFlow`なら`light`、`controlFlow = true`または`protection = "strong"`なら`dispatch`、それ以外は`none`です。 |

明示的なモードは、従来のフラグと保護レベルより優先されます。既存の`tableswitch`と`lookupswitch`の分岐（Kotlinの`when`を含む）も対象になります。例外ハンドラーに対応しています。コンストラクター、クラス初期化子、大きすぎるメソッドは対象外です。

コストと限界: `dispatch`は整数演算を追加するため、実行時コストが増えます。`light`はジャンプを追加し、JITコンパイルに影響することがあります。最近のデコンパイラーはそのブロックを再構成でき、元に近い速度も保証されません。どちらのモードも記号的な復元を防ぎません。制御フローはフレームの再計算を強制するため、クラスパス上に依存JARが必要になることがあります。

## 呼び出しの間接化 {/* #call-indirection */}

`call-indirection`（`calls { enabled = true }`、`--call-indirection`）は、適用可能なstatic・virtual・interface呼び出しを`invokedynamic`に置き換えます。各呼び出し箇所は、エンコードしたowner・メンバー・記述子の文字列と固有の鍵を持ちます。生成されたJava 8の補助クラスが、初回使用時に元の呼び出し元のlookupで対象を解決し、`ConstantCallSite`を設定します。その後はJVMが最適化できます。

- アプリケーションパッケージまたは検出されたエントリーポイントが必要です。リネームの後に実行されるため、エンコードされる参照は最終的な名前を使います。
- コンストラクター、クラス初期化子、合成メソッド、special呼び出し、配列をownerとする呼び出し、シグネチャ多相な呼び出し、一部の呼び出し元依存APIは対象外です。既存のラムダと文字列連結のbootstrap箇所は保たれます。
- エンコード文字列、コードサイズ、定数プールの増加がクラスファイルの制限を超える場合は、直接呼び出しのまま残ることがあります。
- 初回リンケージ時の処理が増え、ウォーム時の性能に影響することがあります。解析者は鍵と解決されたハンドルを復元できます。

### 明示的な呼び出し準備 {/* #explicit-call-preparation */}

`prelinkCalls = true`（`calls { prelink = true }`、`--prelink-calls`）には呼び出しの間接化が必要です。これを有効にすると小さなAPIが埋め込まれ、選んだ起動時点でコードから呼び出して、実際の初回使用より前に呼び出し箇所を解決できます。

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

`prelink`は呼び出し先を実行しませんが、そのクラスを（初期化せずに）読み込み、選択した呼び出し元クラスは初期化します。解決の失敗は例外として伝播します。準備によって実際の初回呼び出しでのデコードとlookupの処理は減りますが、初回使用時の遅延がゼロになる保証はありません。埋め込みはクラスパス上のJARで検証されています。モジュールパスでの利用は個別には検証されていません。

## 整数演算 {/* #integer-arithmetic */}

`integer-arithmetic`（`arithmetic { enabled = true }`、`--integer-arithmetic`）は、範囲を限定して`int`/`long`の加算・減算・XORをキー付きの剰余恒等式で書き換えます。オーバーフロー、オペランドの評価順序、副作用は保たれます。浮動小数点演算、乗算、除算、剰余、シフトは書き換えません。コンストラクター、初期化子、合成メソッドは対象外です。`maxOperationsPerMethod`（`--arithmetic-operations`、既定16）でメソッドあたりの書き換え数を制限します。アプリケーションパッケージが必要です。追加された命令はJITが単純化することがあり、解析者は恒等式を復元できます。

## メソッド仮想化 {/* #method-virtualization */}

`virtualization`は、選択したメソッドを型付きの中間表現に変換し、出力JARに埋め込んだインタープリターで実行します。実行時にObfaryn本体は不要です。

メソッドはクラスまたはメソッドに付けた`@Virtualize`で選びます。パターンによる選択は実験的機能です。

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

- `strict`（既定）は、選択したメソッドが未対応の場合、変換前にエラーになります。`eligible`は未対応のメソッドを通常のバイトコードのまま残し、警告を出します。
- 対応: int系・参照・`float`・`long`・`double`・`void`の戻り値、配列、分岐、ループ、switch、クラスリテラル、型付き例外ハンドラー、`finally`ブロック、throw、一部の呼び出し。仮想化されないもの: コンストラクター、クラス初期化子、モニター、任意の未初期化オブジェクト、旧来のサブルーチン。
- `runtimeGroupSize`（既定8、正の値が必要）は、1つのインタープリターランタイムが扱うメソッド数の上限です。グループは元のパッケージ内にとどまります。グループを小さくするとクラス数とメモリ使用量が増えます。
- `@HotPath`、`@NoVirtualize`、除外指定は選択より優先されます。プラットフォームプロバイダーは、フレームワークのコールバックとそこから呼ばれるメソッドを除外します。

:::warning[実行時コスト]

仮想化されたメソッドは、JITコンパイルされたバイトコードではなくインタープリターで実行されます。プロジェクト自身の合成的な測定（分岐・ループ・配列アクセス・入れ子の呼び出し・例外ハンドラーを含むメソッドで、ウォームアップ500,000回と測定500,000回の呼び出し）では、レイテンシの中央値が元のおよそ**60倍**になり、99パーセンタイルは60〜100倍でばらつきも大きくなりました。実際のオーバーヘッドはメソッドとJVMによって異なります。仮想化は、呼び出し頻度が低く重要なメソッドだけに使ってください。

:::

ランタイムはグループごとにJavaのテンプレートから特殊化されます。メソッドとプログラムの対応は解析によって復元可能なままで、ランタイムのコードと鍵も解析できます。

JARを書き出さずに適用可否を確認するには、次のようにします。

```bash
obfaryn input.jar --virtualize-method 'com/example/.*' \
  --virtualization-analyze-only --virtualization-report virtualization.json
```

## デバッグ情報とメタデータ {/* #debug-information-and-metadata */}

これらの設定は、標準のメタデータTransformer（ID `metadata-strip`）が処理します。

- `stripDebugInfo`（既定`true`）は、行番号、ソースファイル名、ローカル変数名を削除します。そのため出力のスタックトレースには行番号がありません。
- `stripMethodParameters`（既定`true`）は、メソッドのパラメーター名メタデータを削除します。
- `stripGenericSignatures`（既定`false`）は、ジェネリクスのシグネチャ属性を削除します。
- `kotlinMetadataMode`（`auto`、`preserve`、`strip`）はKotlinメタデータを制御します。[設定](./configuration.md#metadata-and-debug-information)を参照してください。

## 整合性保護 {/* #integrity-protection */}

RSA鍵を**両方**指定すると、Obfarynは最終的なJARエントリーのパスと内容のSHA-256一覧にSHA256withRSAで署名し、公開鍵と検証処理だけを埋め込みます。

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out private.pem
openssl pkey -in private.pem -pubout -out public.pem
obfaryn input.jar -o output.jar --integrity-private-key private.pem --integrity-public-key public.pem
```

Gradleでは`integrityPrivateKey`と`integrityPublicKey`を使います。鍵は2048ビット以上のRSAである必要があります。秘密鍵は暗号化されていないPKCS#8（PEMまたはDER）、公開鍵はX.509 SubjectPublicKeyInfo（PEMまたはDER）です。鍵が対応していない場合は出力前にエラーになります。秘密鍵はソース管理にも配布するJARにも含めないでください。

検証は最初の適用可能なクラス初期化時に実行され、ファイルとして存在するJARが必要です。エントリーの改変・追加・削除・重複があると`SecurityException`を投げます。ディレクトリエントリー、圧縮方式、タイムスタンプは検査しません。

限界: 検証はファイルやメモリを継続的に監視しません。また、検証処理と埋め込まれた公開鍵を置き換えられる攻撃者は回避できます。署名済みの入力は再処理できません。Obfarynの後に別のツールがJARを変更すると検査は失敗します。その場合は、最終的に配布する成果物に署名してください。

## 機能ポリシー {/* #feature-policies */}

機能ポリシーは、`com/example/Physics.step(I)I`のような**元の**JVM識別子を使って、各メソッドにどの変換を適用してよいかを決めます。ポリシーにできるのは、その実行で有効なパスの制限または許可だけです。無効なパスを登録することはありません。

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

`@Protection`には`stringEncryption`、`numberObfuscation`、`callIndirection`、`integerArithmetic`、`constantFields`（`INHERIT`、`ENABLED`、`DISABLED`）と`controlFlow`（`INHERIT`、`NONE`、`LIGHT`、`DISPATCH`）があります。ビルド側のルールを使えば、ソースを変更せずに同じことができます。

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

CLIでは`--disable-feature FEATURE=REGEX`で同じ種類のルールを作れます。機能名は`strings`、`numbers`、`control-flow`、`calls`、`integer-arithmetic`、`constant-fields`です。

優先順位（強い順）:

1. クラスの除外指定と`@NoObfuscation`、`@RenameOnly`、`@HotPath`。
2. メソッドの`@Protection`プロパティ。
3. クラスの`@Protection`プロパティ。
4. 一致したルール（機能ごとに最後に一致したルールが有効）。
5. 実行時の既定値。

## 構造上限 {/* #structural-budgets */}

上限は、クラス単位で処理される本体パス（文字列、数値、定数抽出、制御フロー、整数演算、呼び出しの間接化）について、メソッドごとのコード増加を制限します。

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

上限は命令数とバイト数であり、時間の上限ではありません。任意の上限は既定で無制限ですが、クラスファイルのコードサイズ制限は常に適用されます。増加率の検査では、パス全体の累積で`max(original × maxGrowthPercent / 100, original + growthAllowanceInstructions)`個までの出力命令を許容します。

変更は**クラスとパスの単位**で確定します。クラス内の1つのメソッドが上限を超えると、そのパスによるクラス全体の変更がロールバックされ、それ以前のパスの変更は残ります。そのため、メソッド単位のロールバックより多くのコードが読みやすいまま残ることがあります。メソッドごとのレポート（`--transformation-report`）には、各判定とその理由が記録されます。
