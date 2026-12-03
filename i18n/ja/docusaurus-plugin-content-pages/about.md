---
title: 概要
description: Obfarynプロジェクト、メンテナー、ライセンス、関連リソースについて。
---

# Obfarynについて

Obfarynは、[ASM](https://asm.ow2.io/)を基盤として独自に開発されている、Kotlin/JVM・Java JAR向けのオープンソース難読化ツールです。コンパイル済みのバイトコードを変換し、動作の維持を目指しながらJARを解析しにくくします。Gradle、コマンドライン、Kotlin/JVM APIから利用でき、独自のTransformerやプラットフォームプロバイダーで拡張できます。

難読化はプログラムの理解に必要な労力を増やしますが、リバースエンジニアリングを不可能にするものではありません。このドキュメントでは、各変換が何をするか、その保護がどこまで及ぶかを説明し、何を有効にするかを判断できるようにしています。

## メンテナー {/* #maintainer */}

Obfarynは[peco2282](https://github.com/peco2282)が作成・メンテナンスしています。

## ライセンス {/* #license */}

Obfarynのソースコードは[Mozilla Public License 2.0](https://github.com/Obfaryn/Obfaryn/blob/main/LICENSE)の下で提供されています。Obfarynのソースファイルを変更して配布する場合、そのファイルはMPL 2.0の下で入手できる状態にする必要があります。Obfarynを利用するだけの別ファイルには、独自のライセンスを適用できます。

Obfarynは、生成するJARに実行時コード（デコーダー、インタープリター、リンケージの補助要素など）を埋め込みます。[Obfaryn Output and Runtime Exception](https://github.com/Obfaryn/Obfaryn/blob/main/LICENSE-EXCEPTION)により、この埋め込まれたコードを、難読化した出力に含めて任意の条件（プロプライエタリな条件を含む）で配布でき、出力がMPLの対象になることはありません。Obfaryn自体の配布には引き続きMPLが適用されます。

## リソース {/* #resources */}

| リソース | リンク |
| --- | --- |
| ソースコード | [github.com/Obfaryn/Obfaryn](https://github.com/Obfaryn/Obfaryn) |
| リリースと変更履歴 | [GitHub Releases](https://github.com/Obfaryn/Obfaryn/releases) · [CHANGELOG.md](https://github.com/Obfaryn/Obfaryn/blob/main/CHANGELOG.md) |
| Mavenアーティファクト | [Maven Central（`com.peco2282.obfaryn`）](https://central.sonatype.com/namespace/com.peco2282.obfaryn) |
| APIリファレンス（KDoc） | <ApiReferenceLink>APIリファレンス</ApiReferenceLink> |
| バグ報告と機能要望 | [GitHub Issues](https://github.com/Obfaryn/Obfaryn/issues) |
| Organization | [github.com/Obfaryn](https://github.com/Obfaryn) |

APIリファレンスはDokkaで生成され、Obfarynリポジトリから公開されています。このWebサイトはそこへリンクするだけで、複製や再生成は行いません。

## セキュリティ {/* #security */}

セキュリティ上の脆弱性は、公開Issueではなく非公開で報告してください。報告方法は[セキュリティポリシー](https://github.com/Obfaryn/.github/blob/main/SECURITY.md)を参照してください。なお、「十分な労力をかければ難読化を元に戻せる」ことは難読化の性質であり、脆弱性ではありません。

## このWebサイトについて {/* #about-this-website */}

このWebサイトは[Docusaurus](https://docusaurus.io/)で構築し、GitHub Pagesでホストしています。ソースは[github.com/Obfaryn/obfaryn.github.io](https://github.com/Obfaryn/obfaryn.github.io)にあります。誤りの指摘はそちらのIssueやプルリクエストで歓迎します。
