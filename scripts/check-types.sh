#!/usr/bin/env bash
# 各Modの型定義が配置済みで、今のClaude Codeのバージョンで書かれたものかを確かめる。
set -euo pipefail
source "$(dirname "$0")/lib.sh"

current=$(claude_version)
status=0
while read -r mod; do
  laid=$(types_version "$mod")
  if [ -z "$laid" ]; then
    echo "$mod: 型定義が配置されていません。mise run typesを実行してください。" >&2
    status=1
  elif [ "$laid" != "$current" ]; then
    echo "$mod: 型定義はClaude Code ${laid}のものです（今は$current）。mise run typesで配置し直してください。" >&2
    status=1
  else
    echo "$mod: OK（Claude Code $current）"
  fi
done < <(list_mods)
exit $status
