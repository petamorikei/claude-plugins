// ブランチ名から課題IDを取り出し、Linear MCPの応答を読む。`$`を使わない部分。

import type { Issue } from "../types";

// 1つのブランチ名から試す課題IDの数の上限。
const MAX_CANDIDATES = 3;

// 課題IDの形（チームのキー、ハイフン、番号）。前後に英数字が続いていないものだけを取る。
const ISSUE_ID = /(?<![A-Za-z0-9])([A-Za-z][A-Za-z0-9]*-\d+)(?![A-Za-z0-9])/g;

// ブランチ名に含まれる課題IDの候補を、現れた順に大文字で返す（例: petamorikei/dev-195-fix → DEV-195）。
export const issueIdsIn = (branch: string): string[] => {
  const ids: string[] = [];
  for (const match of branch.matchAll(ISSUE_ID)) {
    const id = match[1]?.toUpperCase();
    if (id !== undefined && !ids.includes(id)) {
      ids.push(id);
    }
    if (ids.length === MAX_CANDIDATES) {
      break;
    }
  }
  return ids;
};

// get_issueに頼むフィールド。
export const ISSUE_FIELDS = ["id", "title", "status", "url"] as const;

// get_issueの応答の本文（JSON）から課題を読む。読めなければundefined。
export const parseIssue = (text: string): Issue | undefined => {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const { id, title, status, url } = value as Record<string, unknown>;
  if (typeof id !== "string" || typeof title !== "string" || typeof url !== "string") {
    return undefined;
  }
  return { id, title, status: typeof status === "string" ? status : "", url };
};
