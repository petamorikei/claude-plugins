# 各スクリプトが読み込む共通の関数。

cd "$(git rev-parse --show-toplevel)"

# hooks/hooks.jsonに`modules`があるプラグイン（Mod）のフォルダを1行ずつ出力する。
list_mods() {
  local f
  for f in plugins/*/hooks/hooks.json; do
    [ -f "$f" ] || continue
    if jq -e '.modules | type == "array"' "$f" >/dev/null 2>&1; then
      dirname "$(dirname "$f")"
    fi
  done
}

# 今のClaude Codeのバージョン（例: 2.1.337）。
claude_version() {
  claude --version | awk '{print $1}'
}

# Modに配置された型定義を書いたClaude Codeのバージョン。配置されていなければ空。
types_version() {
  local file="$1/.claude-plugin/types/claude-code/index.d.ts"
  [ -f "$file" ] || return 0
  head -1 "$file" | sed -n 's|^// Written by Claude Code \(.*\)\.$|\1|p'
}
