#!/usr/bin/env bash
# 各Modをtsc -pで型検査する。型定義が配置されていないModは、警告を出して飛ばす（配置にはmise run typesが必要）。
set -euo pipefail
source "$(dirname "$0")/lib.sh"

current=$(claude_version)
status=0
while read -r mod; do
  laid=$(types_version "$mod")
  if [ -z "$laid" ]; then
    echo "警告: ${mod}は型定義が配置されていないため飛ばしました。mise run typesを実行してください。" >&2
    continue
  fi
  if [ "$laid" != "$current" ]; then
    echo "警告: ${mod}の型定義はClaude Code ${laid}のものです（今は$current）。mise run typesで配置し直してください。" >&2
  fi
  tsc -p "$mod" || status=1
done < <(list_mods)
exit $status
