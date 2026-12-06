# claude-plugins

petamorikeiのClaude向けプラグイン集です。このリポジトリは、そのままClaude Codeのプラグインマーケットプレイス（名前は`petamorikei`）として使えます。

## プラグイン

| プラグイン                          | 種類         | 内容                                                                                                                                                    |
| ----------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [tool-hints](plugins/tool-hints/)   | Mod          | 使わせたくないコマンド（`find`、`grep`、`npm`、`npx`、`python3`）を止め、代わりの方法（`fd`、`rg`、リポジトリのパッケージマネージャーなど）を添えて返す |
| [vp-reporter](plugins/vp-reporter/) | スキル + Mod | vpsay（VOICEPEAK）で、作業の進捗と結果を音声で報告する。ターンの終わりには、完了の文と回答の要約を読み上げる                                            |
| [vv-reporter](plugins/vv-reporter/) | スキル + Mod | vvsay（VOICEVOX）で、作業の進捗と結果を音声で報告する。ターンの終わりには、完了の文と回答の要約を読み上げる                                             |
| [linear-band](plugins/linear-band/) | Mod          | 今のブランチ名に含まれるLinearの課題を、プロンプトの上の帯に表示する                                                                                    |

ModはClaude Codeの動きや画面を変えるフック（`hooks/`のTypeScript）を含むプラグインで、Claude Codeでだけ動きます。スキルはほかのAIツールでも使えます。必要なものや使い方は、各プラグインのREADMEを見てください。

## インストール

リポジトリをクローンする必要はありません。Claude Codeのプロンプトで、使いたいプラグインを入れます。

```text
/plugin install tool-hints --marketplace petamorikei/claude-plugins
```

マーケットプレイスを先に追加してから入れることもできます。

```bash
claude plugin marketplace add petamorikei/claude-plugins
claude plugin install linear-band@petamorikei
```

### 設定ファイルで入れる

`~/.claude/settings.json`に書いておくと、新しいマシンでも、セッションの開始後に裏で自動的に入ります。サードパーティのマーケットプレイスは既定では自動更新されないので、`autoUpdate`を付けます。

```json
{
  "extraKnownMarketplaces": {
    "petamorikei": {
      "source": { "source": "github", "repo": "petamorikei/claude-plugins" },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "tool-hints@petamorikei": true
  }
}
```

### スキルだけを入れる（ほかのAIツール）

vp-reporterとvv-reporterのスキルは、`gh skill`でも入れられます。この方法では、ターンの終わりの読み上げ（Mod）は入りません。

```bash
gh skill install petamorikei/claude-plugins plugins/vp-reporter/skills/vp-reporter
```

## 開発

開発の流れ、道具（mise、Bun、Biome、TypeScript）、各プラグインの設計は、[docs/design.md](docs/design.md)にまとめています。

```bash
mise run validate   # マーケットプレイスと全プラグインの検証
mise run test       # Modのテスト
mise run types      # Modの型定義を配置する（Claude Codeを更新したとき）
bun run typecheck   # Modの型検査
```

## ライセンス

[MIT](LICENSE)
