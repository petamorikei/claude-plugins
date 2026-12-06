# claude-plugins設計メモ

Claude向けの自作プラグイン（主にMods）を配布するリポジトリの設計方針と、ここまでの決定事項をまとめる。会話ログに頼らず、後のセッションがこの文書から議論を引き継げるようにするためのもの。

## リポジトリの方針

- リポジトリ: `petamorikei/claude-plugins`（公開/非公開は未決定）
- マーケットプレイス名: `petamorikei`
  - マーケットプレイス名は各マシンの`~/.claude/plugins/known_marketplaces.json`で区別されるローカルな名前で、グローバルに一意である必要はない。
  - 発行元名として使い、自作プラグイン全体の窓口にする。Mods以外のプラグインも載せられるので、名前に`mods`は入れない。
- 範囲: Claude向けのプラグインを集める。
  - Modsは本質的にClaude Codeのエンジン（`$`、`on(...)`）上で動くので、汎用にする余地がない。
  - Agent Skills（`SKILL.md`）もプラグインとして収録する。`vp-reporter`と`vv-reporter`は、元のリポジトリ（`petamorikei/vp-reporter`、`petamorikei/vv-reporter`）から履歴付きで`plugins/`に取り込んだ。
  - スキルは`plugins/<name>/skills/<name>/SKILL.md`に置く。この配置は、Claude Codeのプラグインのスキルとしても、`gh skill`（Agent Skillsの仕様の`skills/*/SKILL.md`を、入れ子の場所でも見つける）からも読める。そのため、Claude Code以外のエージェントへの配布（`gh skill install petamorikei/claude-plugins plugins/<name>/skills/<name>`）も失わない。
  - 同じマシンで両方の経路から入れると、スキルが二重に読み込まれる。Claude Codeにはどちらか一方で入れる。プラグインとして入れたスキルは`<plugin>:<skill>`（例: `vp-reporter:vp-reporter`）という名前になるので、CLAUDE.mdのスキル名や許可ルール（`Skill(vp-reporter)`）もそれに合わせる。
  - 名前に`code`を入れないのは、プラグインの仕組みがClaude Code専用ではない（デスクトップアプリやCoworkでも扱える）ため。公式も`anthropics/claude-plugins-official`。
- 構成: プラグインを集約した1つのリポジトリにする。

```
claude-plugins/
├── .claude-plugin/marketplace.json   # name: "petamorikei"
├── docs/design.md
└── plugins/
    ├── vp-reporter/   # スキル（.claude-plugin/plugin.json、skills/vp-reporter/）
    ├── vv-reporter/   # スキル
    ├── tool-hints/    # Mod（予定）
    ├── voice-done/    # Mod（予定）
    └── linear-band/   # Mod（予定）
```

- 1つのプラグインに1つのフォルダ。1つのModが壊れても、ほかを巻き込まないようにする。
- 別リポジトリに置く方がよいもの（公開範囲を変えたいもの、別のアプリやプロジェクトに付属するもの）は、`marketplace.json`の`source`に`{ "source": "github", "repo": … }`や`{ "source": "git-subdir", "url": …, "path": … }`を書いて窓口にぶら下げる。

## 導入と更新

### 導入（クローン不要）

```bash
claude plugin marketplace add petamorikei/claude-plugins
claude plugin install tool-hints@petamorikei
```

### dotfilesへの組み込み

`~/.claude/settings.json`はdotfilesの`templates/claude-settings.json.tera`から生成されている（`mode = "template"`）。`claude plugin install`が`settings.json`に書き込んだ`enabledPlugins`は、次にdotfilesを適用したときに上書きされる。そのため次のように組み込む。

- `claude plugin marketplace add`は、`~/.claude/plugins/known_marketplaces.json`だけでなく、`settings.json`の`extraKnownMarketplaces`にも登録を書き込む（「declared in user settings」と表示される）。`claude plugin install`は`enabledPlugins`に書き込む。どちらもテンプレートに書いておかないと、次にdotfilesを適用したときに消える。
- そのため、テンプレートに`extraKnownMarketplaces`（`petamorikei`）と`enabledPlugins`（`<plugin>@petamorikei`）を書く。マシンごとの違い（`vpsay`と`vvsay`など）は`mise_env`の条件で切り替える。
  - メイン機（`main`）では、マーケットプレイスの取得元を作業フォルダ（`{"source": "directory", "path": "{{ env.HOME }}/Workspace/claude-plugins"}`）にする。
  - ほかのデスクトップ機は`{"source": "github", "repo": "petamorikei/claude-plugins"}`に`"autoUpdate": true`を付けて足した（dotfilesの`fe8b570`）。サードパーティのマーケットプレイスは、既定では自動更新されないため。デスクトップでないマシンには、まだ入れていない。
- 新しいマシンで、テンプレートの宣言だけでプラグインが自動的に取得されるかは未確認。取得されない場合は、`bootstrap.hooks.post-tools`で`claude plugin marketplace add`と`claude plugin install`を実行する（Linear MCPの`claude mcp add`と同じやり方）。
- 2026-12-05時点の状態: メイン機で作業フォルダをマーケットプレイスとして登録し、`tool-hints@petamorikei`をインストールした（作業フォルダから直接読まれる）。別のフォルダから起動した普段のセッションで、tool-hintsが`grep`を止めることを確認済み。dotfilesのテンプレートにも上の2つを書き足した（未コミット）。

### 更新

1. `plugin.json`の`version`を上げてpushする。
2. 各マシンで`claude plugin marketplace update petamorikei`と`claude plugin update <plugin>`を実行する。
3. Claude Codeを再起動する（再起動しないと反映されない）。

### 非公開にする場合の注意

- 導入するときに認証の入力は求められない。各マシンで、github.comに対するGitの認証情報（`gh auth setup-git`など）があらかじめ必要。
- miseでディレクトリごとにGitHubアカウントを切り替えているが、取得はClaude Codeのプロセスから行われる。そのため、グローバルで有効なアカウントの認証情報が使われると考えられる。リポジトリを置くアカウントと揃えておく。

## 開発の流れ

開発用のマシンでは、GitHubではなく作業フォルダそのものをマーケットプレイスとして登録する（`claude plugin marketplace add ~/Workspace/claude-plugins`）。`source`が相対パスのプラグインは、インストール時のコピーではなく作業フォルダから直接読まれる。編集してから`/reload-plugins`を実行すれば、再インストールもバージョンの更新もなしに反映される。読み直すのは`/reload-plugins`を実行したセッションだけなので、作業中のほかのセッションに勝手に反映されることもない。

1. `plugins/<name>/`で編集する。
2. 静的な検査を行う。
   - `claude plugin validate .`（マーケットプレイス全体）と`claude plugin validate plugins/<name>`
   - `tsc -p plugins/<name>`（Mod）
   - `claude plugin test plugins/<name>`（Mod）
3. `/reload-plugins`で読み直して、実際の動きを確かめる。インストールしていないプラグインは、`claude --plugin-dir plugins/<name>`で起動したセッションで試す。
4. `version`を上げてpushする（ほかのデスクトップ機は自動更新で新しい版を取る。`version`を上げないと取りに来ない）。
5. pushする前に、鍵や認証情報が紛れていないかをスキャンする。

`CLAUDE_CODE_PLUGIN_DIRS`で作業フォルダを直接読み込む方法は採らない。作業フォルダは開いている全セッションから監視されるので、編集中の保存が作業中のセッションにまで反映されてしまうため。

## Modの作り方（公式の想定）

- Mod専用の雛形を作るコマンドはない。`claude plugin init`が作るのは別の種類のプラグイン（コマンド型のhooks、`~/.claude/skills/<name>/`）。Modは次のファイルを直接書く。
  - `.claude-plugin/plugin.json`
  - `hooks/hooks.json`（`{ "modules": ["./register.tsx"] }`）
  - `hooks/register.tsx`（または`.ts`）。`export const register: Register = (on, options) => { ... }`
  - `$.state`を使う場合は`types/index.d.ts`（型の契約）。`plugin.json`の`"types"`に書く。
  - テストは`*.test.ts`/`*.test.tsx`。
- 手本は`plugin-authoring`スキルに付いている例（`pane.tsx`、`band.tsx`、`tool-call.ts`、`menu.tsx`、`look.ts`とそのテスト）。
- Bunなどのプロジェクトにはしない。ビルドの工程はなく、TypeScriptはエンジンがそのまま読む。
  - Modは独自の環境で動き、NodeもDOMもない（`URL`、`TextEncoder`、`AbortController`、`crypto.subtle`などのWeb APIはある）。外の世界には`$`（`$.fs`、`$.process`、`$.model`など）を通して触る。
  - 読み込めるのはプラグイン自身のファイルだけで、`import`宣言で読む（`require`なし。`import()`を含むモジュールは読み込まれない）。npmのパッケージは実行時に使えない。
  - `'claude-code'`からは型だけを`import type`する（実行時は空）。
  - `$`を、フックのあるファイルの外へ渡すときは、渡す先を関数宣言（`function speak($) { ... }`）にする。別ファイルのアロー関数（関数式）に渡すと、モジュールが読み込まれない（エンジンが静的に調べる）。`$`は呼び出す場所で`$.noun.event(...)`と書き、`on`は`on("<event>", hook)`の形で呼ぶ。このリポジトリでは、フックと`$`を使う処理を同じファイルに置いている。
- 型定義はエンジンが書く。対話セッションでModを読み込んだとき（`--plugin-dir`など）だけ、`<mod>/.claude-plugin/types/`へ、APIと組み込みツールの型、つながっているMCPツールの型、`tsconfig.json`が置かれる（エンジンがそこに`.gitignore`も置く）。Mod自身の`tsconfig.json`はそれを`extends`する。
  - `claude plugin validate`と`claude plugin test`では配置されないことを確認済み。
  - インストール済みのプラグインとして読み込んだときも配置されない（リファレンスによる）。
  - 型定義の1行目に、書いたClaude Codeのバージョンが入る（`// Written by Claude Code 2.1.337.`）。
- 検査に使う外部ツールは`tsc`（TypeScript 5.4以上）だけ。テストは`claude plugin test`が`'claude-code/testing'`のキットで実行するので、`bun test`やVitestは使わない。

## 開発用の道具

`~/Workspace/templates`のbunテンプレートの部品を持ってきて組み立てた（`./init.ts -t bun`での生成は、`bun init`の構成と`tsconfig.json`がModに合わないため使わない）。

| ファイル                                  | 役割                                                                                                                                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mise.toml`                               | bun、jq、prekのバージョンを固定する。Claude Code特有のタスクもここに置く                                                                                           |
| `package.json`                            | 開発用の道具（`@biomejs/biome`、`typescript`）と、`check`（Biome）、`typecheck`（各Modの`tsc -p`）のスクリプト。各プラグインのフォルダには`package.json`を置かない |
| `biome.json`                              | テンプレートの`default.json`に、`.claude-plugin/types/`を検査対象から外す設定を足したもの。Markdownも整形される                                                    |
| `prek.toml`                               | Gitのフック（コミット時にBiomeなどを実行）                                                                                                                         |
| `.claude/settings.json`、`.claude/hooks/` | 編集後の自動整形（`post-edit.sh`）と、終了時の検査（`stop-check.sh`）。`stop-check.sh`は、ルートで`tsc --noEmit`を1回実行する代わりに`bun run typecheck`を呼ぶ     |
| `scripts/`                                | miseのタスクと`typecheck`の中身                                                                                                                                    |

miseのタスク（Claude Code特有の事情で、ときどき実行するもの）:

| タスク                 | 内容                                                                       | いつ実行するか                                   |
| ---------------------- | -------------------------------------------------------------------------- | ------------------------------------------------ |
| `mise run types`       | 全Modを`--plugin-dir`で読み込んでClaude Codeを一度起動し、型定義を配置する | Modを新しく作ったとき、Claude Codeを更新したとき |
| `mise run types:check` | 型定義が配置済みで、今のClaude Codeのバージョンで書かれたものかを確かめる  | 型検査がおかしいとき                             |
| `mise run validate`    | マーケットプレイス全体と各プラグインを`claude plugin validate`で検査する   | pushする前、Claude Codeを更新したとき            |
| `mise run test`        | テストを持つModを`claude plugin test`で実行する                            | pushする前、Claude Codeを更新したとき            |

- `bun run typecheck`は、型定義がまだ配置されていないModを警告を出して飛ばす。バージョンが古いときも警告だけ出す（`stop-check.sh`から呼ばれるので、対話セッションが必要な配置を求めて終了を止め続けないようにするため）。厳しく確かめるときは`mise run types:check`を使う。
- `mise run types`は対話セッションを起動するので、Claude Codeからではなく自分のターミナルで実行する。そのフォルダを初めて開くときは、信頼の確認画面に答える必要がある。

## 共通の設計原則

- **素通りへの備え**: フックが例外を投げたり時間切れになったりすると、そのフックは飛ばされて処理が続く。止める役割のフックには`.catch`を付ける。
- **`.catch`の限界**: `.catch`はModが読み込まれなかった場合（`register`の失敗、登録漏れ）を守れない。セキュリティ上のガードは、本体の仕組み（`permissions.deny`など）を最後の砦として残す。
- **壊れたことの検出**:
  - Claude Codeを更新したら、`validate`、`tsc`、`test`を実行する。型定義は読み込むたびに作り直されるので、APIが変わると型エラーとして出る。
  - 実行時の失敗は`.catch`で`next.error`を読み取り、トーストや音声で知らせる。
  - 従来型のSessionStartフックで、バージョンが変わったら検査を自動で走らせる案もある（未実装）。
- **強制力**: `tool.call`フックで`{ deny }`を返すと、ツールは実行されない（モデルは無視できず、サブエージェントの呼び出しにも効く）。ただし止められるのは判定に一致したものだけ。`bash -c`、`xargs`、絶対パスなどで判定をすり抜ける余地は、`permissions.deny`と同じく残る。

## 各プラグインの仕様

### tool-hints（Mod）

拒否されたツールに、代わりの方法を添えたメッセージを返す。

- `tool.call`（Bash）で次のコマンドを検出し、`{ deny }`で代わりを示す。自動の書き換えはしない（`grep`と`rg`は正規表現の方言、`-r`や`-c`の扱い、終了コードなどが違い、結果が静かに変わる危険があるため）。
  - `find` → `fd`
  - `grep` → `rg`
  - `npm`/`npx` → そのリポジトリが使っているツール。作業フォルダから上にたどって判定する。

    | 見つかったもの                     | 案内する内容                                                          |
    | ---------------------------------- | --------------------------------------------------------------------- |
    | `bun.lock` / `bun.lockb`           | `bun` / `bunx`                                                        |
    | `pnpm-lock.yaml`                   | `pnpm` / `pnpm dlx`                                                   |
    | `package.json`の`packageManager`欄 | そこに書かれたツール                                                  |
    | 判定できない                       | 「bunかpnpmか、このリポジトリで使っている方を確認して使ってください」 |

  - `python3` → 決まった代わりは示さない。「用途に応じてbashやTypeScriptなど別の手段で書いてください」と返す。
- `permissions.deny`はdotfilesのテンプレートに残す。Modが落ちても本体の拒否が効く。
- `.catch`は`next(e)`に任せる形にする（本体の拒否が残っているので、素通りしても安全）。
- CLAUDE.mdには「最初から`fd`/`rg`を使う」という短い1行を残し、最初の無駄な1回を減らす。

実装（`plugins/tool-hints/`、v0.1.0）:

- `hooks/detect.ts`: コマンド文字列の簡易な字句解析。引用符、エスケープ、演算子、サブシェル、コマンド置換、コメント、ヒアドキュメント（本文は読み飛ばす）、ヒアストリング（`<<<`）を区別する。
  - 前置き（`env`、`sudo`、`xargs`、`command`など）、パス付きの名前（`/usr/bin/find`）、`bash -c '...'`の中身も調べる。本体の`deny`では拾えない`xargs grep`なども止める。
  - `git grep`、`rg 'grep|find'`、引用符の中、コメント、コミットメッセージのヒアドキュメントは止めない。
  - `command -v npm`（コマンドがあるかを調べるだけ）は止めない。`.catch`は例外しか拾わないので、誤検出には逃げ道がない。誤検出を見つけたらテストを足して直す。
- `hooks/register.ts`: `tool.call`（Bash）のフック。止める対象があれば`{ deny }`で理由と代わりを返す。npm/npxのときだけ、`$.session.cwd()`から上にたどってパッケージマネージャーを判定する。
- テスト（`claude plugin test`、54件）: `tests/detect.test.ts`（字句解析）と`tests/hook.test.ts`（エンジンを通したフック）。
  - テストの`on`はすべてのプラグインの下に入る。`$`の呼び出し（`session.cwd`、`fs.exists`、`fs.read`など）に答えるときは`{ value: ... }`で包む（イベント自身の結果を返すのは`tool.call`などのイベントのとき）。
  - テストの環境にはファイルもプロセスもないので、必要なものはすべて差し替える。
- 本番の設定との組み合わせ: `claude -p --plugin-dir plugins/tool-hints`で、`permissions.deny`のある実際の設定のもと`find`を実行させ、Modの拒否メッセージがモデルに届くことを確認した（デバッグログでも、Modが`next()`を呼ばずに答え、下の処理は何も動かなかったことを確認）。Modの`tool.call`は本体の権限チェックより先に動く。
- 型検査: TypeScript 7.0.2で、スキルに付いている型定義を使った一時的な`tsconfig.json`から検査が通ることを確認した。リポジトリの`bun run typecheck`は、`mise run types`で型定義を配置するまでtool-hintsを飛ばす（`stop-check.sh`の型検査もそれまでは働かない）。

### voice-done（Mod、vp-reporter/vv-reporterに同梱）

ターンが終わったときに、最終回答を短く要約して読み上げる。

- 置き場所: 独立したプラグインにせず、vp-reporterとvv-reporterの各プラグインに、スキルと並べてフック（Mod）として入れた（v1.1.0）。
  - 口調ファイル（`skills/<name>/characters/*.md`）と、キャラクターを調べるスクリプト（`skills/<name>/scripts/voice-profile.sh`）を、同じプラグインの中（`$.plugin.root`）から確実に読めるため。
  - メイン機はvp、ほかはvvという切り替えが、どちらのプラグインを有効にするかで決まる（`userConfig`が要らない）。
  - その代わり、Claude Codeへはレポーターを`gh skill`ではなくプラグインとして入れる（スキル名が`vp-reporter:vp-reporter`になる）。`gh skill`で入れた場合はスキルだけが入り、読み上げはない。
- ファイル構成: `hooks/register.ts`、`hooks/voice-done.ts`、`hooks/hooks.json`、`tests/voice-done.test.ts`は2つのプラグインで同じ中身にし、違い（読み上げコマンド、スクリプトの場所、既定の完了の文）は`hooks/config.ts`に置く。コミット時にprekが`scripts/check-shared.sh`で2つを照合する（プラグインは自分のフォルダの外のファイルを読み込めないため、共通のファイルを1か所に置けない）。
- 動き:
  - `turn.complete`で、`e.reason === "answer"`かつ`e.agentId === undefined`（メインのターン）かつ回答が空でないときだけ動かす。中断、拒否、エラー、サブエージェントやチームメイトのターンは読まない。
  - ターンの終わりを遅らせないよう、`$.clock.after(0, ...)`で後から実行する。
  - `voice-profile.sh`を`$.process.run`で実行して口調ファイルを得て、`$.model.complete`（`haiku`、20秒で打ち切り）で最終回答（先頭8,000字）を60字以内の読み上げ文にまとめる。英単語はカタカナに直させ、コード、パス、URLは含めない。
  - まず完了の文を読み上げ、続けて要約を読み上げる。要約だけでは作業中の報告と区別しづらく、ターンが終わったと分かりにくかったため（v1.2.0で追加）。要約のプロンプトでは、完了した旨を繰り返さないよう指示する。要約を作れなかったときは完了の文だけを読む。
  - 完了の文はキャラクターごとに、口調ファイルの`- 完了の文: 〜`の行に書く（v1.3.0）。例: 夏色花梨は「作業が完了したわよ。結果を報告するわね」。行がないときは`config.ts`の`opening`（「作業が完了しました。結果を報告します」）を読む。要約のプロンプトに渡す口調からは、この行を除く。
  - 要約は、完了の文を読んでいる間に並行して作る（時間稼ぎ）。実測（ターン終了を0秒として）:
    - 夏色花梨の完了の文は、合成1.3〜1.7秒、音声約4.0秒で、言い終えるのは5.3〜5.7秒後。短い「作業が完了したわよ」（音声1.9秒）では、Haikuが遅いとき最大3.5秒の間が空いたため、長くした。
    - 要約の準備（口調ファイル0.2秒、Haiku 0.9〜4.6秒）は、完了の文が終わる前にたいてい済む。
    - 対話セッションでの実測: 完了の文の再生開始0.2秒、要約の完成2.1秒、完了の文の終了5.9秒、要約の終了12.4秒。
  - 読み上げコマンドは、完了の文と要約が重ならないものにする。vvは`vvsay --bg --queue <文>`、vpは`vpsay --bg --queue <文>`。要約の合成は完了の文の再生中に進むので、間が空きにくい。失敗しても会話には影響させない。
  - vpsayに順番待ち（`--queue`）が入るまでは、`--bg`なしの`vpsay <文>`で再生が終わるまで待っていた。そのため、要約の合成（約1.5秒）が完了の文の後に始まり、その分だけ間が空いていた（v1.4.0で`--queue`に切り替え）。
  - 合成した音声のキャッシュ（同じ文を再合成しない）は、vpsayにもvvsayにも実装しない。完了の文の合成（1〜1.7秒）を待ってから読み始めることは受け入れる。入れるならModではなくvpsay/vvsay側になる（Modが音声ファイルを直接再生すると、順番待ちを通らないため）。
  - `claude -p`では、読み上げの前にプロセスが終わることがある（`$.session.waitUntil`は使っていない。自動化した実行で読み上げないのは、むしろ望ましいと考えた）。
- テスト（各11件）: `mock.clock`で時計を進め、`process.run`と`model.complete`を差し替えて、読み上げるコマンドと、読み上げないターンを確かめる。
- 途中経過の報告は今まで通りモデル（スキル）に任せる。フックが受け取れるのはツール名とコマンド文字列だけで、作業の意図を伝えられず、報告の質が落ちるため。
- 導入（メイン機は済み。dotfilesの`b7ca480`）:
  - Claude Codeへのvp-reporterの入れ方を、`gh skill`からプラグイン（`vp-reporter@petamorikei`）に切り替えた。`~/.claude/skills/vp-reporter`を消し（二重読み込みを防ぐ）、dotfilesの`config.main.toml`のフックは`gh skill install`から、そのフォルダを消す処理に変えた。
  - 許可ルール`Skill(vp-reporter)`を`Skill(vp-reporter:vp-reporter)`にし、CLAUDE.mdのスキル名を合わせた。
  - dotfilesのテンプレートで、メイン機の`Stop`フックから`vpsay "作業が完了したわよ！"`を外した。
  - CLAUDE.mdに「最後の完了報告はフックが行うので省く」と書き足した（モデルの報告と二重にならないようにする）。
  - ほかのデスクトップ機も、同じ手順でvv-reporterをプラグインに切り替えた（dotfilesの`fe8b570`）。メイン機では`config.desktop.toml`も適用されるが、vv-reporterのプラグインは有効にしない（完了時の読み上げが二重になるため）。

### linear-band（Mod）

ブランチに紐づくLinearの課題を、プロンプトの上の帯（`AbovePrompt`）に表示する（v0.1.0）。

```text
DEV-195 作り直しで、CPUが空いている時間を減らす · Backlog
```

- 表示: 課題ID（クリックでLinearの課題ページを開く`Link`）、タイトル、ステータス（薄い色）。課題がないときは帯を出さない（`next(e)`）。アンケートが帯を使っているとき（`hasSurvey`）も譲る。
- 課題ID: `$.vcs.detect({ path: "." })`の`branch`から、「英字で始まる英数字、ハイフン、番号」で前後に英数字が続かないものを、現れた順に最大3つ候補にし、大文字にする（`petamorikei/dev-195-rebuild`→`DEV-195`）。チームのキーやワークスペース名はコードに書かない（ワークスペースはLinear MCPのログインで決まる）。候補を順に引き、見つかった最初の課題を出す。
- 取得: `$.mcp.connect(server)`で接続してから`$.mcp.call(server, "get_issue", { id, fields: ["id", "title", "status", "url"] })`。応答は平らなJSON。見つからないIDは`isError`。サーバー名は`linear-server`、`claude.ai Linear`の順に、つながったものを使う。許可の確認は出ない。
  - `session.start`の時点ではMCPサーバーがまだつながっておらず、`connect`なしで`call`すると「servers with tools: none」で失敗する。
- 更新: `session.start`、`prompt.submit`、`turn.complete`で、ブランチを調べ直す。どれも`$.clock.after(0, ...)`で後から実行し、会話を遅らせない。`prompt.submit`のフックには、失敗してもプロンプトを送る`.catch`を付けた。
- キャッシュ: 課題IDごとに5分間（見つからなかったことも含む）。モジュールの変数なので、読み込み直すと空に戻る。帯に出す課題は`$.state`（`linear-band.issue`、型は`types/index.d.ts`）に置き、描画で読む。
- `$`を受け取る関数（`fetchIssue`、`issueFor`、`refresh`）は、ファイルの一番上の階層に置く（`const`のアロー関数でよい。Biomeの規則に合わせてこの形にした）。`register`の中に置くと、モジュールが読み込まれない。
- テスト（20件）: 課題IDの取り出しと応答の読み取り、`$.ui.mount`で帯を描いたときのリンク、候補の飛ばし、ブランチが変わったときの差し替え、キャッシュ。テストの`vcs.detect`はエンジンのイベントなので、`{ value }`で包まずに結果を返す。返す`root`は調べるフォルダかその上（`/`）にする。`ui.find`の`Link`の`text`はリンク先と表示文字列をつなげたものなので、`props.href`と`children`で確かめる。
- 実機の確認（2026-12-06）: このリポジトリを`dev-195-linear-band-check`ブランチにして`--plugin-dir`で起動し、帯が表示された。`get_issue`は264msで返った。
- 導入: メイン機とほかのデスクトップ機で有効にした（dotfilesの`a539b22`）。Linear MCPがつながっていないマシンでは、帯が出ないだけで害はない。

## 不採用にしたもの

| 案                                                                | 不採用の理由                                                                                                                                                                                             |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Codexによるプランレビューの強制（`ExitPlanMode`の`deny`）         | 「今回はレビュー不要」とユーザーが伝える使い方ができなくなる。Modにはその意図が分からない                                                                                                                |
| `gh-account-guard.sh`のMod化（`mise exec -- gh`への自動書き換え） | 得られるのは拒否と再実行の1往復（セッションごとに1回程度）の削減だけ。代わりに、複雑なコマンドの書き換えの頑丈さ、許可ルールとの一致、トランスクリプトの分かりやすさを失う。今のシェルスクリプトを続ける |
| iTerm2の`cc-status`の呼び出しを1つにまとめる                      | iTerm2側が設定するものなので、こちらでは変更しない                                                                                                                                                       |
| 全プロンプトに音声報告をModで付ける（途中経過を含む）             | 報告の質が落ちるため、完了報告だけに絞った（voice-done）                                                                                                                                                 |

## 確認済みの事項

公開（2026-12-06）の後に確かめた。

- `--plugin-dir`とインストール済みで同じ名前のプラグイン: `--plugin-dir`のほうが読み込まれ、インストール済みの版は上書きされる（デバッグログに「Plugin "tool-hints" from --plugin-dir overrides installed version」）。二重には読み込まれない。
- `gh skill install petamorikei/claude-plugins plugins/<name>/skills/<name>`: pushしたリポジトリから、vp-reporterとvv-reporterのスキルが口調ファイルとスクリプトごと入る。更新元の記録（`github-repo`、`github-path`）も新しいリポジトリを指す。
- `settings.json`に書くだけで新しいマシンに入るか: 入る。空の設定フォルダ（`CLAUDE_CONFIG_DIR`）に`extraKnownMarketplaces`（GitHub）と`enabledPlugins`だけを書いて起動すると、マーケットプレイスの取得、プラグインの取得、Modの読み込みまで自動で進んだ（ログインしていなくても進む）。
  - 公式ドキュメント（<https://code.claude.com/docs/en/plugins/loading.md>）によると、取得はセッション開始後に裏で行われる。そのため、新しいマシンの最初のセッションでは、まだ読み込まれていないことがある。`claude -p`では`CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1`で取得を待たせられる。
  - ユーザー設定では確認画面は出ない。プロジェクトの`.claude/settings.json`に書いた場合は、フォルダの信頼が必要で、プラグインも自動では入らない。
- サードパーティのマーケットプレイスの自動更新: 既定では無効。`extraKnownMarketplaces`の項目に`"autoUpdate": true`を書くか、`/plugin`の画面で有効にする。有効にすると、対話セッションで最初のメッセージを送ってから最大10分後に更新を確かめる。新しい版は次の起動か`/reload-plugins`で読み込まれる。プラグインの`version`が変わったときだけ新しい版を取得するので、変更を配るときは`version`を上げる。
  - `directory`のマーケットプレイス（メイン機）は、フォルダから直接読むので更新の手順は要らない。
- `petamorikei`というマーケットプレイス名: ローカルのフォルダからも、GitHubからも、この名前で登録できた（予約名として弾かれない）。

## 未確認事項

なし。

- `--resume`で再開したときに`$.state`が引き継がれるかは確かめていないが、確かめる必要がなくなった。`$.state`を使うのはlinear-bandだけで、セッションの開始時に今のブランチから課題を取り直すため、引き継がれなくても表示は変わらない。

## 決定事項

- リポジトリは公開（`petamorikei/claude-plugins`）。旧`petamorikei/vp-reporter`と`petamorikei/vv-reporter`はアーカイブした。
- ライセンスはMIT（リポジトリ直下の`LICENSE`と、各プラグインの`plugin.json`）。
- 作った順番: tool-hints → voice-done → linear-band。tool-hintsはリスクが一番低く、テストで確かめやすいので、最初に作って一通りの流れを確かめた。
