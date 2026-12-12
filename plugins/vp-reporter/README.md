# VP Reporter スキル

vpsayコマンド（VOICEPEAK）を使用して、作業の進捗状況や結果を音声で報告する、AIエージェント向けのスキルです（[Agent Skills](https://agentskills.io/)形式）。
読み上げナレーターに合わせた口調で報告します。

Claude CodeとCodexで動作を確認しています。Claude Codeにプラグインとして入れると、ターンの終わりに回答の要約も読み上げます。

| 機能                   | Claude Code                     | Codex                                   | そのほかのエージェント |
| ---------------------- | ------------------------------- | --------------------------------------- | ---------------------- |
| 作業中の報告           | ○                               | ○（許可ルールが必要）                   | 未確認                 |
| 口調の反映             | ○（読み込み時に自動で埋め込む） | ○（エージェントがスクリプトを実行する） | 未確認                 |
| 完了時の要約の読み上げ | ○（プラグインのみ）             | なし（完了もスキルで報告する）          | なし                   |

## インストール

### 前提条件

- [VOICEPEAK](https://www.ah-soft.com/voice/)と、使いたいナレーターがインストールされていること
- [vpsay CLI](https://github.com/petamorikei/voicepeak-cli)の`--queue`に対応した版がインストールされていること
- vpsay の設定ファイル `~/.config/vpsay/config.toml` で `default_preset` が設定されていること

```toml
default_preset = "karin-custom"

[[presets]]
name = "karin-custom"
narrator = "Natsuki Karin"   # vpsay --list-narrator に表示される名前
```

```bash
vpsay --list-presets   # (default) の付いたプリセットのナレーターで読み上げます
```

### Claude Codeへの追加

次のどちらかの方法でインストールします。同じマシンで両方を使うと、同じスキルが二重に読み込まれます。

#### Claude Codeのプラグインとして

Claude Codeのプロンプトで実行します。スキルは`vp-reporter:vp-reporter`という名前で読み込まれます。

```
/plugin install vp-reporter --marketplace petamorikei/claude-plugins
```

更新：

```bash
claude plugin marketplace update petamorikei
claude plugin update vp-reporter@petamorikei
```

#### `gh skill`で

[GitHub CLI](https://cli.github.com/)の`gh skill`でインストールします（`--agent claude-code`なら`~/.claude/skills/vp-reporter/`に入ります）：

```bash
gh skill install petamorikei/claude-plugins plugins/vp-reporter/skills/vp-reporter --agent claude-code --scope user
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
codex plugin add vp-reporter@petamorikei
```

Codexのサンドボックスの中ではvpsayが失敗するため、サンドボックスの外での実行を許可するルールを`~/.codex/rules/`の`.rules`ファイルに書きます。シンボリックリンクにしたファイルは読み込まれません。

```python
prefix_rule(pattern = ["vpsay", "--bg", "--queue"], decision = "allow")
```

Claude Codeとの違い：

- 口調はスキルの読み込み時に埋め込まれないので、Codexが最初の報告の前に`scripts/voice-profile.sh`を実行して調べます。
- 次の「完了時の読み上げ」はありません。完了の報告も、作業中の報告と同じくスキルで行います。

### そのほかのエージェントへの追加

Agent Skillsに対応したエージェントなら、`gh skill`で入れられます。`--agent`に指定できる名前は`gh skill install --help`で確認できます。動作は確認していません。

```bash
gh skill install petamorikei/claude-plugins plugins/vp-reporter/skills/vp-reporter --agent <エージェント名> --scope user
```

シェルのコマンドをサンドボックスの中で実行するエージェントでは、vpsayをサンドボックスの外で実行できるように許可してください。

## 完了時の読み上げ（Claude Codeのプラグインとして入れた場合）

プラグインとして入れると、スキルに加えてフック（Mod）も読み込まれます。メインの会話のターンが答えて終わるたびに、vpsayでキャラクターの完了の文（夏色花梨なら「作業が完了したわよ。結果を報告するわね」）を読み上げ、続けて、最終回答をモデル（Haiku）で短くまとめた要約を読み上げます。冒頭の完了の文で、作業中の報告と区別できます。要約は完了の文を読んでいる間に作るので、間が空きにくくなっています。

- 口調はスキルと同じく、vpsayの`default_preset`から調べたキャラクターの口調ファイルに従います。
- 中断、エラー、サブエージェントやチームメイトのターンでは読み上げません。
- 完了の文は、口調ファイル（`characters/*.md`）の`- 完了の文: 〜`の行です。この行がないときは、`hooks/config.ts`の`opening`を読み上げます。
- 要約を作れなかったときは、完了の文だけを読み上げます。
- 要約と読み上げはターンが終わった後に実行するので、ターンの終わりは遅れません。
- 要約のモデル呼び出しは、セッションのコストに数えられます。
- `gh skill`で入れた場合はスキルだけが入り、この読み上げはありません。

## 使い方

スキルをインストールすると、エージェントが作業中に自動的にvpsayコマンドで音声報告を行います。

```bash
# 使用例（夏色花梨の場合）
vpsay --bg --queue "ビルドを開始するわよ"
vpsay --bg --queue "テストが完了したわよ"
```

- `--queue` により、報告は呼び出した順に、重ならずに読み上げられます。
- ナレーターを変えるときは、vpsay の `default_preset` を変更します。スキルは vpsay の設定からナレーターを調べ、そのナレーターの口調ファイルを使います。
- 報告のガイドラインなど、スキルの詳細な動作仕様は [SKILL.md](skills/vp-reporter/SKILL.md) を参照してください。

## ナレーターと口調

`skills/vp-reporter/characters/` に口調ファイルがあるナレーター：

- 夏色花梨（`Natsuki Karin`）

それ以外のナレーター（6ナレーターセットなど）は汎用の丁寧な口調（`skills/vp-reporter/characters/_generic.md`）で報告します。

### ナレーターを追加する

`skills/vp-reporter/characters/<vpsay --list-narrator に表示される名前>.md` を作成します（例: `skills/vp-reporter/characters/Natsuki Karin.md`）。
VOICEPEAK のナレーター名は英語表記です。日本語名ではなく、`--list-narrator` の表示どおりのファイル名にしてください。
既存のファイルと同じく、設定・報告での口調・例を書いてください。

## ファイル構成

```
vp-reporter/
├── README.md                     # このファイル
├── LICENSE                       # MITライセンス
└── skills/vp-reporter/           # gh skillがインストールするスキル本体
    ├── SKILL.md                  # スキル定義（Claude Codeでは読み込み時に現在のナレーターの口調を埋め込む）
    ├── scripts/voice-profile.sh  # vpsayの設定からナレーターを調べ、口調ファイルを出力
    └── characters/               # ナレーターごとの口調ファイル
        ├── _generic.md           # 専用ファイルがないときの汎用口調
        └── Natsuki Karin.md      # 夏色花梨
```

`gh skill`がインストールするのは`skills/vp-reporter/`の中身だけです。

## トラブルシューティング

### vpsayコマンドが見つからない

```bash
which vpsay
```

インストールされていない場合は、[voicepeak-cli](https://github.com/petamorikei/voicepeak-cli)をインストールしてください。

### 音声が再生されない

1. VOICEPEAKとナレーターがインストールされているか確認
2. `vpsay --list-presets` でデフォルトプリセットが設定されているか確認
3. 音量設定を確認

## ライセンス

[MIT License](LICENSE)

VOICEPEAK の各ナレーターには、それぞれの利用規約があります。生成した音声を公開する場合は、各ナレーターの規約に従ってください。

## 関連リンク

- [VOICEPEAK](https://www.ah-soft.com/voice/)
- [voicepeak-cli (vpsay command)](https://github.com/petamorikei/voicepeak-cli)
