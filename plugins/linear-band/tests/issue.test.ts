import { describe, expect, test } from "claude-code/testing";
import { issueIdsIn, parseIssue } from "../hooks/issue";

describe("ブランチ名から課題IDを取り出す", () => {
  const cases: [string, string[]][] = [
    ["petamorikei/dev-195-rebuild", ["DEV-195"]],
    ["DEV-195", ["DEV-195"]],
    ["feature/abc-12", ["ABC-12"]],
    ["dev-195-fix-2", ["DEV-195", "FIX-2"]],
    ["a-1-b-2-c-3-d-4", ["A-1", "B-2", "C-3"]],
    ["dev-1-dev-1", ["DEV-1"]],
    ["eng2-7", ["ENG2-7"]],
    ["main", []],
    ["release-v2", []],
    ["2024-05-01", []],
    ["x-12a", []],
    ["", []],
  ];
  for (const [branch, ids] of cases) {
    test(branch === "" ? "（空）" : branch, () => {
      expect(issueIdsIn(branch)).toEqual(ids);
    });
  }
});

describe("get_issueの応答を読む", () => {
  test("課題を読む", () => {
    const text = JSON.stringify({
      id: "DEV-195",
      title: "作り直し",
      status: "In Progress",
      url: "https://linear.app/x/issue/DEV-195",
    });
    expect(parseIssue(text)).toEqual({
      id: "DEV-195",
      title: "作り直し",
      status: "In Progress",
      url: "https://linear.app/x/issue/DEV-195",
    });
  });

  test("ステータスがなければ空にする", () => {
    expect(parseIssue(JSON.stringify({ id: "A-1", title: "t", url: "u" }))?.status).toBe("");
  });

  test("読めない応答はundefined", () => {
    expect(parseIssue("not json")).toBeUndefined();
    expect(parseIssue("null")).toBeUndefined();
    expect(parseIssue(JSON.stringify({ id: "A-1" }))).toBeUndefined();
  });
});
