# VV Reporter スキル

vvsayコマンド（VOICEVOX）を使用して、作業の進捗状況や結果を音声で報告する、AIエージェント向けのスキルです（[Agent Skills](https://agentskills.io/)形式）。
読み上げキャラクターに合わせた口調で報告します。

Claude CodeとCodexで動作を確認しています。Claude Codeにプラグインとして入れると、ターンの終わりに回答の要約も読み上げます。

| 機能                   | Claude Code                     | Codex                                   | そのほかのエージェント |
| ---------------------- | ------------------------------- | --------------------------------------- | ---------------------- |
| 作業中の報告           | ○                               | ○（許可ルールが必要）                   | 未確認                 |
| 口調の反映             | ○（読み込み時に自動で埋め込む） | ○（エージェントがスクリプトを実行する） | 未確認                 |
| 完了時の要約の読み上げ | ○（プラグインのみ）             | なし（完了もスキルで報告する）          | なし                   |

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

#### `gh skill`で

[GitHub CLI](https://cli.github.com/)の`gh skill`でインストールします（`--agent claude-code`なら`~/.claude/skills/vv-reporter/`に入ります）：

```bash
gh skill install petamorikei/claude-plugins plugins/vv-reporter/skills/vv-reporter --agent claude-code --scope user
```

更新：

```bash
gh skill update --all
```

`gh skill`はインストール時にファイルの実行権限を保持しないため、`SKILL.md`はスクリプトを`bash`経由で実行します。

### Codexへの追加

プラグインとして入れます：

```bash
codex plugin marketplace add petamorikei/claude-plugins
codex plugin add vv-reporter@petamorikei
```

Codexのサンドボックスの中ではvvsayが失敗するため、サンドボックスの外での実行を許可するルールを`~/.codex/rules/`の`.rules`ファイルに書きます。シンボリックリンクにしたファイルは読み込まれません。

```python
prefix_rule(pattern = ["vvsay", "--bg", "--queue"], decision = "allow")
```

Claude Codeとの違い：

- 口調はスキルの読み込み時に埋め込まれないので、Codexが最初の報告の前に`scripts/voice-profile.sh`を実行して調べます。
- 次の「完了時の読み上げ」はありません。完了の報告も、作業中の報告と同じくスキルで行います。

### そのほかのエージェントへの追加

Agent Skillsに対応したエージェントなら、`gh skill`で入れられます。`--agent`に指定できる名前は`gh skill install --help`で確認できます。動作は確認していません。

```bash
gh skill install petamorikei/claude-plugins plugins/vv-reporter/skills/vv-reporter --agent <エージェント名> --scope user
```

シェルのコマンドをサンドボックスの中で実行するエージェントでは、vvsayをサンドボックスの外で実行できるように許可してください。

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

スキルをインストールすると、エージェントが作業中に自動的にvvsayコマンドで音声報告を行います。

```bash
# 使用例（ずんだもんの場合）
vvsay --bg --queue "ビルドを開始するのだ"
vvsay --bg --queue "テストが完了したのだ"
```

- `--queue` により、報告は呼び出した順に、重ならずに読み上げられます。
- キャラクターを変えるときは、vvsay の `default_preset` を変更します。スキルは vvsay の設定からキャラクターを調べ、そのキャラクターの口調ファイルを使います。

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
    ├── SKILL.md                  # スキル定義（Claude Codeでは読み込み時に現在のキャラクターの口調を埋め込む）
    ├── scripts/voice-profile.sh  # vvsayの設定からキャラクターを調べ、口調ファイルを出力
    └── characters/               # キャラクターごとの口調ファイル
        ├── _generic.md           # 専用ファイルがないときの汎用口調
        └── ずんだもん.md など
```

`gh skill`がインストールするのは`skills/vv-reporter/`の中身だけです。

## ライセンス

[MIT License](LICENSE)

VOICEVOX の各キャラクターには、それぞれの利用規約があります。生成した音声を公開する場合は、各キャラクターの規約に従ってください。
