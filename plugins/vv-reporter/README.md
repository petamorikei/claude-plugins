# VV Reporter スキル

vvsayコマンド（VOICEVOX）を使用して、作業の進捗状況や結果を音声で報告するClaudeスキルです。
読み上げキャラクターに合わせた口調で報告します。

## インストール

### 前提条件

- [vvsay CLI](https://github.com/petamorikei/voicevox-cli)がインストールされ、`vvsay --setup` で VOICEVOX CORE を導入済みであること
- vvsay の設定ファイル `~/.config/vvsay/config.toml` で `default_preset` が設定されていること

```bash
vvsay --list-presets   # (default) の付いたプリセットのキャラクターで読み上げます
```

### Claude Codeへの追加

次のどちらかの方法でインストールします。同じマシンで両方を使うと、同じスキルが二重に読み込まれます。

#### Claude Codeのプラグインとして

Claude Codeのプロンプトで実行します。スキルは`vv-reporter:vv-reporter`という名前で読み込まれます。

```
/plugin install vv-reporter --marketplace petamorikei/claude-plugins
```

更新：

```bash
claude plugin marketplace update petamorikei
claude plugin update vv-reporter@petamorikei
```

#### `gh skill`で（Claude Code以外のエージェントにも入れられます）

[GitHub CLI](https://cli.github.com/)の`gh skill`でインストールします（`--agent claude-code`なら`~/.claude/skills/vv-reporter/`に入ります）：

```bash
gh skill install petamorikei/claude-plugins plugins/vv-reporter/skills/vv-reporter --agent claude-code --scope user
```

更新：

```bash
gh skill update --all
```

`gh skill`はインストール時にファイルの実行権限を保持しないため、`SKILL.md`はスクリプトを`bash`経由で実行します。

## 完了時の読み上げ（Claude Codeのプラグインとして入れた場合）

プラグインとして入れると、スキルに加えてフック（Mod）も読み込まれます。メインの会話のターンが答えて終わるたびに、vvsayでキャラクターの完了の文（ずんだもんなら「作業が完了したのだ。結果を報告するのだ」）を読み上げ、続けて、最終回答をモデル（Haiku）で短くまとめた要約を読み上げます。冒頭の完了の文で、作業中の報告と区別できます。要約は完了の文を読んでいる間に作るので、間が空きにくくなっています。

- 口調はスキルと同じく、vvsayの`default_preset`から調べたキャラクターの口調ファイルに従います。
- 中断、エラー、サブエージェントやチームメイトのターンでは読み上げません。
- 完了の文は、口調ファイル（`characters/*.md`）の`- 完了の文: 〜`の行です。この行がないときは、`hooks/config.ts`の`opening`を読み上げます。
- 要約を作れなかったときは、完了の文だけを読み上げます。
- 要約と読み上げはターンが終わった後に実行するので、ターンの終わりは遅れません。
- 要約のモデル呼び出しは、セッションのコストに数えられます。
- `gh skill`で入れた場合はスキルだけが入り、この読み上げはありません。

## 使い方

スキルをインストールすると、Claudeが作業中に自動的にvvsayコマンドで音声報告を行います。

```bash
# 使用例（ずんだもんの場合）
vvsay --bg --queue "ビルドを開始するのだ"
vvsay --bg --queue "テストが完了したのだ"
```

- `--queue` により、報告は呼び出した順に、重ならずに読み上げられます。
- キャラクターを変えるときは、vvsay の `default_preset` を変更します。スキルは読み込み時に vvsay の設定からキャラクターを調べ、そのキャラクターの口調ファイルを使います。

## キャラクターと口調

`skills/vv-reporter/characters/` に口調ファイルがあるキャラクター：

ずんだもん、四国めたん、春日部つむぎ、雨晴はう、波音リツ、冥鳴ひまり、九州そら、玄野武宏、白上虎太郎、青山龍星、もち子さん

それ以外のキャラクターは汎用の丁寧な口調（`skills/vv-reporter/characters/_generic.md`）で報告します。

口調ファイルは、[VOICEVOX 公式のキャラクター紹介](https://voicevox.hiroshiba.jp/dormitory/)と[キャラクターの呼称表](https://voicevox.hiroshiba.jp/dormitory/call_names/)を根拠にしています。
公式に語尾の指定がないキャラクターは、公式の人物像に合わせて報告用の口調を決めており、各ファイルにその旨を記載しています。

### キャラクターを追加する

`skills/vv-reporter/characters/<vvsay --list-narrator に表示される名前>.md` を作成します。既存のファイルと同じく、公式設定（出典付き）・報告での口調・例を書いてください。

## ファイル構成

```
vv-reporter/
├── README.md                     # このファイル
├── LICENSE                       # MITライセンス
└── skills/vv-reporter/           # gh skillがインストールするスキル本体
    ├── SKILL.md                  # スキル定義（読み込み時に現在のキャラクターの口調を埋め込む）
    ├── scripts/voice-profile.sh  # vvsayの設定からキャラクターを調べ、口調ファイルを出力
    └── characters/               # キャラクターごとの口調ファイル
        ├── _generic.md           # 専用ファイルがないときの汎用口調
        └── ずんだもん.md など
```

`gh skill`がインストールするのは`skills/vv-reporter/`の中身だけです。

## ライセンス

[MIT License](LICENSE)

VOICEVOX の各キャラクターには、それぞれの利用規約があります。生成した音声を公開する場合は、各キャラクターの規約に従ってください。
