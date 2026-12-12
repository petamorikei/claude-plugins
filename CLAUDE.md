# claude-plugins

Claude向けのプラグインを集めたマーケットプレイス（名前は`petamorikei`）。公開リポジトリ。

## 構成

- 1つのプラグインに1つのフォルダ（`plugins/<name>/`）。`.claude-plugin/marketplace.json`に載せる。
- Mod: `.claude-plugin/plugin.json`、`hooks/hooks.json`（`{ "modules": ["./register.ts"] }`）、`hooks/register.ts(x)`、テストは`tests/*.test.ts(x)`。`$.state`を使うなら`types/index.d.ts`を`plugin.json`の`"types"`に書く。
- スキルは`plugins/<name>/skills/<name>/SKILL.md`に置く。Claude Codeのプラグインとしても、`gh skill install petamorikei/claude-plugins plugins/<name>/skills/<name>`でも入る。同じマシンに両方から入れると二重に読み込まれる。

## 開発

- 実際の動きは`claude --plugin-dir plugins/<name>`で起動したセッションで確かめる。
- 検査:
  - `mise run validate`: `claude plugin validate`（マーケットプレイスと全プラグイン）
  - `mise run test`: `claude plugin test`（`bun test`やVitestは使わない）
  - `bun run typecheck`: 各Modの`tsc -p`。型定義（`.claude-plugin/types/`）は`mise run types`で配置する。対話セッションを起動するので、ユーザーが自分のターミナルで実行する。Claude Codeを更新したら配置し直す。
- 変更を配るときは`plugin.json`の`version`を上げる。インストール済みの環境は、`version`が変わったときだけ新しい版を取得する。
- prekがコミット時にBiomeと`scripts/check-shared.sh`を実行する。

## Modを書くときの注意

- 実行環境にNodeもDOMもない。外の世界には`$`（`$.fs`、`$.process`、`$.model`、`$.mcp`など）を通して触る。読み込めるのはプラグイン自身のファイルだけで、`'claude-code'`からは`import type`だけ。
- `$`を受け取る関数は、ファイルの一番上の階層に置く（`const`のアロー関数でよい）。`register`の中で定義した関数に`$`を渡すと、モジュールが読み込まれない。別ファイルに渡すなら、渡す先は関数宣言にする。
- フックが例外を投げると、そのフックは飛ばされて処理が続く。止める役割のフックには`.catch`を付け（`validate`も指摘する）、セキュリティ上のガードは本体の`permissions.deny`も残す。
- 会話を遅らせない処理（読み上げ、取得）は`$.clock.after(0, ...)`で後から実行する。
- テスト（`claude-code/testing`）:
  - `on`のスタブはすべてのプラグインの下に入る。`$`の呼び出しには`{ value }`で包んで答え、エンジンのイベント（`vcs.detect`、`tool.call`など）には結果をそのまま返す。
  - ファイルもプロセスもないので、必要なものはすべて差し替える。時計は`mock.clock(on).advance(ms)`。

## プラグインごとの注意

- **tool-hints**: 止めて代わりを案内するだけで、コマンドを書き換えない（`grep`と`rg`などは方言が違い、結果が静かに変わるため）。誤検出を見つけたらテストを足して直す。
- **vp-reporter / vv-reporter**: `hooks/`の`register.ts`、`voice-done.ts`、`hooks.json`と`tests/voice-done.test.ts`は2つで同じ中身にする（`check-shared.sh`が照合する）。違いは`hooks/config.ts`だけに置く。キャラクターの口調ファイル（`skills/<name>/characters/*.md`）には、ターン終了時に最初に読む`- 完了の文: 〜`の行を書く。
- **vp-reporter / vv-reporterの`SKILL.md`**: Claude Code以外のエージェントでも使うので、標準（Agent Skills）の機能だけで成り立つように書く。`` !`...` ``での口調の埋め込みはClaude Code向けの最適化で、埋め込まれないときはエージェントがスクリプトを実行する。その手順は埋め込みの後ろの別の節に置く（前に置くと、Claudeが埋め込み済みでもスクリプトを実行した）。2つの`SKILL.md`は対称に直し、Claude CodeとCodexの両方で確かめる。
- **vp-reporter / vv-reporterの`.codex-plugin/plugin.json`**: Claude用の`plugin.json`と同じ内容に、空の`hooks`を足したもの。これがないと、CodexがMod用の`hooks/hooks.json`を読もうとして警告を出す。`version`などは両方を一緒に変える（`check-shared.sh`が照合する）。
- **linear-band**: ブランチは`$.session.cwd()`（Claudeのシェルの`cd`に追従する）のフォルダで調べる。`"."`は起動したフォルダのままで、`git worktree add`して`cd`する使い方では課題が出ない。`session.start`の時点ではMCPサーバーがまだつながっていないので、`$.mcp.call`の前に`$.mcp.connect`する。
