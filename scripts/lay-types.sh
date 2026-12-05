#!/usr/bin/env bash
# Claude Codeは、対話セッションでModを読み込んだときだけ、Modの.claude-plugin/types/に型定義を配置する。
# claude plugin validateやclaude plugin testでは配置されないため、全Modを--plugin-dirで読み込んで一度起動する。
set -euo pipefail
source "$(dirname "$0")/lib.sh"

args=()
while read -r mod; do
  args+=(--plugin-dir "$mod")
done < <(list_mods)

if [ ${#args[@]} -eq 0 ]; then
  echo "Modがないため、何もしません。"
  exit 0
fi

echo "Claude Codeを起動して型定義を配置します。終了しない場合は/exitで終了してください。"
claude "${args[@]}" "/exit"

exec bash "$(dirname "$0")/check-types.sh"
