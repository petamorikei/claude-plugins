# claude-plugins設計メモ

Claude向けの自作プラグイン（主にMods）を配布するリポジトリの設計方針と、ここまでの決定事項をまとめる。会話ログに頼らず、後のセッションがこの文書から議論を引き継げるようにするためのもの。

## リポジトリの方針

- リポジトリ: `petamorikei/claude-plugins`（公開/非公開は未決定）
- マーケットプレイス名: `petamorikei`
  - マーケットプレイス名は各マシンの`~/.claude/plugins/known_marketplaces.json`で区別されるローカルな名前で、グローバルに一意である必要はない。
  - 発行元名として使い、自作プラグイン全体の窓口にする。Mods以外のプラグインも載せられるので、名前に`mods`は入れない。
- 範囲: Claude専用。
  - Modsは本質的にClaude Codeのエンジン（`$`、`on(...)`）上で動くので、汎用にする余地がない。
  - 複数のエージェントで使える汎用のもの（Agent Skills、`SKILL.md`）は、このリポジトリに入れず`gh skill`で配る。`vp-reporter`と`vv-reporter`は今の各リポジトリ（`petamorikei/vp-reporter`など）に残す。
  - 名前に`code`を入れないのは、プラグインの仕組みがClaude Code専用ではない（デスクトップアプリやCoworkでも扱える）ため。公式も`anthropics/claude-plugins-official`。
- 構成: プラグインを集約した1つのリポジトリにする。

```
claude-plugins/
├── .claude-plugin/marketplace.json   # name: "petamorikei"
├── docs/design.md
└── plugins/
    ├── tool-hints/
    ├── voice-done/
    └── linear-band/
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

- マーケットプレイスの登録とインストールは、`bootstrap.hooks.post-tools`で行う（Linear MCPの`claude mcp add`と同じやり方）。登録先の`known_marketplaces.json`はテンプレートの管理外なので残る。
- 有効化はテンプレートの`enabledPlugins`に書く。マシンごとの違い（`vpsay`と`vvsay`など）は`mise_env`の条件で切り替える。

### 更新

1. `plugin.json`の`version`を上げてpushする。
2. 各マシンで`claude plugin marketplace update petamorikei`と`claude plugin update <plugin>`を実行する。
3. Claude Codeを再起動する（再起動しないと反映されない）。

### 非公開にする場合の注意

- 導入するときに認証の入力は求められない。各マシンで、github.comに対するGitの認証情報（`gh auth setup-git`など）があらかじめ必要。
- miseでディレクトリごとにGitHubアカウントを切り替えているが、取得はClaude Codeのプロセスから行われる。そのため、グローバルで有効なアカウントの認証情報が使われると考えられる。リポジトリを置くアカウントと揃えておく。

## 開発の流れ

1. `plugins/<name>/`で編集する。
2. 静的な検査を行う。
   - `claude plugin validate plugins/<name>`
   - `tsc -p plugins/<name>`
   - `claude plugin test plugins/<name>`
3. `claude --plugin-dir ~/Workspace/claude-plugins/plugins/<name>`で起動したセッションで、実際の動きを確かめる。インストール済みの同じプラグインがあるときは、`claude plugin disable`で止めてから試す（同じ名前が二重に読み込まれたときの挙動は未確認）。
4. `version`を上げてpushする。
5. pushする前に、鍵や認証情報が紛れていないかをスキャンする。

`CLAUDE_CODE_PLUGIN_DIRS`で作業フォルダを直接読み込む方法は採らない。作業フォルダは開いている全セッションから監視されるので、編集中の保存が作業中のセッションにまで反映されてしまうため。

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

    | 見つかったもの | 案内する内容 |
    | --- | --- |
    | `bun.lock` / `bun.lockb` | `bun` / `bunx` |
    | `pnpm-lock.yaml` | `pnpm` / `pnpm dlx` |
    | `package.json`の`packageManager`欄 | そこに書かれたツール |
    | 判定できない | 「bunかpnpmか、このリポジトリで使っている方を確認して使ってください」 |

  - `python3` → 決まった代わりは示さない。「用途に応じてbashやTypeScriptなど別の手段で書いてください」と返す。
- `permissions.deny`はdotfilesのテンプレートに残す。Modが落ちても本体の拒否が効く。
- `.catch`は`next(e)`に任せる形にする（本体の拒否が残っているので、素通りしても安全）。
- 判定は本体の`deny`より狭く（保守的に）作る。`git grep`や`rg ... | grep`などを誤って拒否しないよう、テストで確かめる。`deny`では拾えない形（`xargs grep`など）まで止めるかは、誤検出との兼ね合いで後で決める。
- CLAUDE.mdには「最初から`fd`/`rg`を使う」という短い1行を残し、最初の無駄な1回を減らす。

### voice-done（Mod）

ターンが終わったときに、最終回答を短く要約して読み上げる。

- `turn.complete`で、`e.reason === 'answer'`かつ`e.agentId === undefined`（メインのターン）のときだけ動かす。今の`Stop`フックと同じタイミング。
  - 中断、拒否、エラーで止まったときに読み上げを分けるかは任意。
- `$.model.complete`（Haiku程度のモデル）で、最終回答から読み上げ用の要約を作る（カタカナに変換し、20字程度にまとめる）。
- `$.process.spawn`で`vpsay --bg`（メイン機）または`vvsay --bg --queue`（デスクトップ機）を呼ぶ。どちらを使うかは`userConfig`か実行時の判定で切り替える。
- ターンの終わりを遅らせないよう、要約と読み上げは待たずに後で実行する。
- 途中経過の報告は今まで通りモデル（vp-reporter/vv-reporterのスキル）に任せる。フックが受け取れるのはツール名とコマンド文字列だけで、作業の意図を伝えられず、報告の質が落ちるため。
- 導入するときに併せて行うこと:
  - dotfilesのテンプレートから、`Stop`フックの`vpsay "作業が完了したわよ！"`を削除する。
  - CLAUDE.mdに「最後の完了報告はフックが行うので不要」と書き足す（モデルの報告と二重にならないようにする）。
- 未決事項: 要約の口調。vp-reporterは夏色花梨の口調で固定、vv-reporterは`vvsay`の設定（`default_preset`）からキャラクターを取得している。

### linear-band（Mod）

ブランチに紐づくLinearの課題を、プロンプトの上の帯（`AbovePrompt`）に表示する。

- ブランチ名から課題IDを汎用の正規表現（`[A-Za-z]+-\d+`のような形）で取り出す。チーム名やワークスペース名はコードに書かない（ワークスペースはLinear MCPのログインで決まる）。
- 課題のタイトルとステータスを、Mod側からLinear MCPを呼んで取得する。Modから呼べるかは、作り始めるときに最初に確かめる。
- 取得結果をキャッシュし、MCPを呼ぶ頻度を抑える。

## 不採用にしたもの

| 案 | 不採用の理由 |
| --- | --- |
| Codexによるプランレビューの強制（`ExitPlanMode`の`deny`） | 「今回はレビュー不要」とユーザーが伝える使い方ができなくなる。Modにはその意図が分からない |
| `gh-account-guard.sh`のMod化（`mise exec -- gh`への自動書き換え） | 得られるのは拒否と再実行の1往復（セッションごとに1回程度）の削減だけ。代わりに、複雑なコマンドの書き換えの頑丈さ、許可ルールとの一致、トランスクリプトの分かりやすさを失う。今のシェルスクリプトを続ける |
| iTerm2の`cc-status`の呼び出しを1つにまとめる | iTerm2側が設定するものなので、こちらでは変更しない |
| 全プロンプトに音声報告をModで付ける（途中経過を含む） | 報告の質が落ちるため、完了報告だけに絞った（voice-done） |

## 未確認事項

- インストール済みのプラグインと同じ名前を`--plugin-dir`でも読み込んだときの挙動（優先されるのはどちらか、二重に動くか）。
- サードパーティのマーケットプレイスに自動更新があるか。
- `settings.json`の`extraKnownMarketplaces`に書くだけで、新しいマシンに自動で導入されるか。
- `petamorikei`が`marketplace add`のときに予約名として弾かれないか（`claude plugin validate`は通ることを確認済み）。
- `--resume`で再開したときに、`$.state`が引き継がれるか。

## 未決事項

- リポジトリの公開/非公開。
- 作る順番の予定: tool-hints → voice-done → linear-band。tool-hintsはリスクが一番低く、テストで確かめやすいので、最初に作って一通りの流れを確かめる。
