#!/usr/bin/env bash
# *.test.ts / *.test.tsxを持つModを、claude plugin testで実行する。
set -euo pipefail
source "$(dirname "$0")/lib.sh"

ran=0
while read -r mod; do
  if fd -q -e ts -e tsx --glob '*.test.*' "$mod"; then
    claude plugin test "$mod"
    ran=1
  fi
done < <(list_mods)
[ $ran -eq 1 ] || echo "テストを持つModはありません。"
