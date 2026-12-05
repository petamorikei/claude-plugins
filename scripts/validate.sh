#!/usr/bin/env bash
# マーケットプレイス全体と、各プラグインをclaude plugin validateで検査する。
set -euo pipefail
source "$(dirname "$0")/lib.sh"

claude plugin validate .
for plugin in plugins/*/; do
  claude plugin validate "${plugin%/}"
done
