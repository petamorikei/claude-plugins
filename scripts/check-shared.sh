#!/usr/bin/env bash
# vp-reporterとvv-reporterで同じ中身にするファイル（完了時の読み上げ）が、ずれていないかを確かめる。
# プラグインごとの違いはhooks/config.tsに置く。
set -euo pipefail
source "$(dirname "$0")/lib.sh"

status=0
for file in hooks/voice-done.ts hooks/register.ts hooks/hooks.json tests/voice-done.test.ts; do
  if ! cmp -s "plugins/vp-reporter/$file" "plugins/vv-reporter/$file"; then
    echo "plugins/vp-reporter/${file}とplugins/vv-reporter/${file}の中身が違います。片方の変更をもう片方にも反映してください。" >&2
    status=1
  fi
done
# Codex用のplugin.jsonは、Claude用と同じ内容に「フックなし」を足したもの。
# これがないと、CodexがClaude Code用のhooks/hooks.jsonを読もうとして警告を出す。
for plugin in vp-reporter vv-reporter; do
  if ! diff <(jq -S '. + {hooks: {hooks: {}}}' "plugins/$plugin/.claude-plugin/plugin.json") \
    <(jq -S . "plugins/$plugin/.codex-plugin/plugin.json") >&2; then
    echo "plugins/${plugin}の.claude-plugin/plugin.jsonと.codex-plugin/plugin.jsonがずれています。versionなどを両方で揃えてください。" >&2
    status=1
  fi
done
exit $status
