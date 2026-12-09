# linear-band

Claudeが作業しているフォルダのブランチ名に含まれるLinearの課題を、Claude Codeのプロンプトの上の帯に表示するMod（Claude Codeのプラグイン）です。

```text
DEV-195 作り直しで、CPUが空いている時間を減らす · In Progress
```

- 課題ID（例: `DEV-195`）は、ブランチ名から取り出します（例: `petamorikei/dev-195-rebuild`）。チームのキーは決め打ちせず、「英字で始まる英数字、ハイフン、番号」の形をすべて候補にし、Linearで見つかった最初の課題を表示します。
- 調べるのは、Claudeが今作業しているフォルダです。Claudeがシェルで`cd`してワークツリーに入れば、そのワークツリーのブランチの課題に切り替わります。
- 課題IDはLinearの紫のバッジで表示し、Claudeの出力本文と見分けやすくしています。クリックすると、Linearの課題ページを開きます。
- ブランチ名に課題IDがないとき、課題が見つからないときは、帯を出しません。
- セッションの開始時、プロンプトを送ったとき、ターンが終わったときに、ブランチを調べ直します。取得した課題は5分間使い回します。

## 必要なもの

- Claude CodeにLinearのMCPサーバーがつながっていること。サーバー名は`linear-server`か`claude.ai Linear`（`/mcp`に表示される名前）を探します。
- 課題の取得は、ModがMCPを直接呼ぶので、許可の確認は出ません。

## インストール

```text
/plugin install linear-band --marketplace petamorikei/claude-plugins
```
