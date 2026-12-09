// linear-band: 今のブランチ名に含まれるLinearの課題を、プロンプトの上の帯に表示する。

import type { EngineInterface, McpToolResult, Register } from "claude-code";
import { atom, read, update } from "claude-code";
import type { Issue } from "../types";
import { ISSUE_FIELDS, issueIdsIn, parseIssue } from "./issue";

const shown = atom({ plugin: "linear-band", key: "issue" } as const, null);

// Linear MCPのサーバー名の候補。/mcpに表示される名前で、つながった最初のものを使う。
const SERVERS = ["linear-server", "claude.ai Linear"] as const;

// 課題IDのバッジの背景色（Linearのブランドカラー）。
const LINEAR_PURPLE = "#5E6AD2";

// 取得した課題（見つからなかったことを含む）を使い回す時間。
const CACHE_MS = 5 * 60_000;

const textOf = (result: McpToolResult): string =>
  result.content.map((block) => (block.type === "text" ? (block.text ?? "") : "")).join("");

// 課題IDごとの取得結果。nullは見つからなかったこと。モジュールが読み込み直されると空に戻る。
const cache = new Map<string, { issue: Issue | null; at: number }>();

const fetchIssue = async ($: EngineInterface, id: string): Promise<Issue | null> => {
  for (const server of SERVERS) {
    const connected = await $.mcp.connect(server).catch(() => undefined);
    if (connected?.isConnected !== true) {
      continue;
    }
    const result = await $.mcp.call(server, "get_issue", { id, fields: [...ISSUE_FIELDS] });
    return result.isError ? null : (parseIssue(textOf(result)) ?? null);
  }
  return null;
};

const issueFor = async ($: EngineInterface, id: string): Promise<Issue | null> => {
  const now = await $.clock.now();
  const hit = cache.get(id);
  if (hit !== undefined && now - hit.at < CACHE_MS) {
    return hit.issue;
  }
  const issue = await fetchIssue($, id);
  cache.set(id, { issue, at: now });
  return issue;
};

// 今のブランチを調べ、帯に出す課題を決め直す。
// 調べるのはClaudeの作業フォルダ（シェルの`cd`を含む）。
const refresh = async ($: EngineInterface): Promise<void> => {
  try {
    const copy = await $.vcs.detect({ path: await $.session.cwd() });
    let issue: Issue | null = null;
    for (const id of issueIdsIn(copy?.branch ?? "")) {
      issue = await issueFor($, id);
      if (issue !== null) {
        break;
      }
    }
    const found = issue;
    await update($, shown, () => found);
  } catch {
    // 調べられなかったときは、今の帯をそのまま残す。
  }
};

export const register: Register = (on) => {
  // ブランチは会話の途中でも変わるので、セッションの開始時に加えて、プロンプトを送ったときとターンが終わったときにも調べ直す。
  // どれも待たずに後から実行し、会話を遅らせない。
  on("session.start", async ($, e, next) => {
    const result = await next(e);
    $.clock.after(0, () => {
      void refresh($);
    });
    return result;
  });

  on("prompt.submit", ($, e, next) => {
    $.clock.after(0, () => {
      void refresh($);
    });
    return next(e);
  })
    // 失敗してもプロンプトは止めずに送る。
    .catch((_$, e, next) => next(e));

  on("turn.complete", async ($, e, next) => {
    const result = await next(e);
    $.clock.after(0, () => {
      void refresh($);
    });
    return result;
  });

  on("ui.render", { component: "AbovePrompt" }, async ($, e, next) => {
    const issue = await read($, shown);
    if (issue === null || e.props.hasSurvey) {
      return next(e);
    }
    const { Box, Link, Text } = $.ui.resolve(e);
    return (
      <Box>
        <Link href={issue.url}>
          <Text backgroundColor={LINEAR_PURPLE} color="#FFFFFF" bold>
            {` ${issue.id} `}
          </Text>
        </Link>
        <Text> {issue.title}</Text>
        {issue.status === "" ? null : <Text dimColor> · {issue.status}</Text>}
      </Box>
    );
  });
};
