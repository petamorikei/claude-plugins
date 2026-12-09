import type { McpToolResult, On, VcsWorkingCopy } from "claude-code";
import { type Engine, expect, mock, test } from "claude-code/testing";

const BAND = {
  plugin: "linear-band",
  component: "AbovePrompt",
  surface: "terminal",
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const;

const copy = (branch: string | null): VcsWorkingCopy => ({
  vcs: "git",
  root: "/",
  mainRoot: null,
  revision: "abc",
  branch,
  defaultBranch: "main",
  remote: null,
});

const found = (id: string, title: string, status: string): McpToolResult => ({
  content: [{ type: "text", text: JSON.stringify({ id, title, status, url: `https://linear.app/x/issue/${id}` }) }],
  isError: false,
});

const NOT_FOUND: McpToolResult = {
  content: [{ type: "text", text: "Could not find referenced Issue." }],
  isError: true,
};

// cwd: Claudeの作業フォルダ。branch: そのフォルダのブランチ（ほかのフォルダは`main`）。
type World = { cwd: string; branch: string | null; asked: string[]; advance: () => Promise<void> };

// テストの`on`はすべてのプラグインの下に入る。`$`の呼び出しに答えるときは`{ value }`で包む。
const stub = (on: On, issues: Record<string, McpToolResult>, branch: string | null): World => {
  const clock = mock.clock(on);
  const world: World = { cwd: "/repo", branch, asked: [], advance: () => clock.advance(10) };
  on("session.start", (_, e) => ({ cwd: e.cwd }));
  on("turn.complete", (_, e) => ({ text: e.answer }));
  // vcs.detectはエンジンのイベントなので、結果をそのまま返す。
  on("session.cwd", () => ({ value: world.cwd }));
  on("vcs.detect", (_, e) => copy(e.path === world.cwd ? world.branch : "main"));
  on("mcp.connect", (_, e) => ({ value: { isConnected: true, server: e.server } }));
  on("mcp.call", (_, e) => {
    const id = String(e.args.id);
    world.asked.push(id);
    return { value: issues[id] ?? NOT_FOUND };
  });
  return world;
};

// 帯のリンク（リンク先と表示する文字列）。`text`はリンク先と表示する文字列をつなげたものなので使わない。
const linkIn = async (ui: Pick<Awaited<ReturnType<Engine["ui"]["mount"]>>, "find">) => {
  const link = await ui.find({ type: "Link" });
  return link === undefined ? undefined : { href: link.props.href, children: link.children };
};
// 課題IDは、Linearの紫の背景に白の太字のバッジとして描く。
const linkTo = (id: string) => ({
  href: `https://linear.app/x/issue/${id}`,
  children: [
    { type: "Text", props: { backgroundColor: "#5E6AD2", color: "#FFFFFF", bold: true }, children: [` ${id} `] },
  ],
});

const start = async ($: Engine, world: World) => {
  await $.session.start({ cwd: "/repo", surface: "terminal", isInteractive: true });
  await world.advance();
};

test("ブランチの課題を帯に出す", async ($, on) => {
  const world = stub(on, { "DEV-195": found("DEV-195", "作り直し", "In Progress") }, "petamorikei/dev-195-rebuild");
  await start($, world);

  const ui = await $.ui.mount(BAND);
  expect(await linkIn(ui)).toEqual(linkTo("DEV-195"));
  expect((await ui.find({ type: "Text", text: /作り直し/ }))?.text).toBe(" 作り直し");
  expect((await ui.find({ type: "Text", text: /In Progress/ }))?.text).toBe(" · In Progress");
  await ui.unmount();
});

test("見つからない候補は飛ばして、次の候補を出す", async ($, on) => {
  const world = stub(on, { "FIX-2": found("FIX-2", "直す", "Todo") }, "rel-9-fix-2");
  await start($, world);

  expect(world.asked).toEqual(["REL-9", "FIX-2"]);
  const ui = await $.ui.mount(BAND);
  expect(await linkIn(ui)).toEqual(linkTo("FIX-2"));
  await ui.unmount();
});

test("課題IDのないブランチでは帯を出さない", async ($, on) => {
  const world = stub(on, {}, "main");
  await start($, world);

  expect(world.asked).toEqual([]);
  const ui = await $.ui.mount(BAND);
  expect(await linkIn(ui)).toBeUndefined();
  await ui.unmount();
});

test("ブランチが変わったら、ターンの終わりに帯を差し替える", async ($, on) => {
  const world = stub(
    on,
    { "DEV-1": found("DEV-1", "一つ目", "Todo"), "DEV-2": found("DEV-2", "二つ目", "Todo") },
    "dev-1-first",
  );
  await start($, world);

  world.branch = "dev-2-second";
  await $.turn.complete({ answer: "ok", reason: "answer", turnId: "t", durationMs: 1, isAborted: false } as never);
  await world.advance();

  const ui = await $.ui.mount(BAND);
  expect(await linkIn(ui)).toEqual(linkTo("DEV-2"));
  await ui.unmount();
});

test("取得した課題は使い回す", async ($, on) => {
  const world = stub(on, { "DEV-7": found("DEV-7", "七", "Todo") }, "dev-7");
  await start($, world);
  await $.turn.complete({ answer: "ok", reason: "answer", turnId: "t", durationMs: 1, isAborted: false } as never);
  await world.advance();

  expect(world.asked).toEqual(["DEV-7"]);
});

test("Claudeがワークツリーにcdしたら、ターンの終わりにそのブランチの課題を出す", async ($, on) => {
  const world = stub(on, { "DEV-219": found("DEV-219", "カーソル", "In Progress") }, null);
  await start($, world);

  world.cwd = "/repo/.claude/worktrees/dev-219-cursor";
  world.branch = "petamorikei/dev-219-viewer-pointer-cursor";
  await $.turn.complete({ answer: "ok", reason: "answer", turnId: "t", durationMs: 1, isAborted: false } as never);
  await world.advance();

  const ui = await $.ui.mount(BAND);
  expect(await linkIn(ui)).toEqual(linkTo("DEV-219"));
  await ui.unmount();
});
