import type { On } from "claude-code";
import { describe, expect, test } from "claude-code/testing";

// テストの`on`はすべてのプラグインの下に入る。Bashの実行の代わりに答え、作業フォルダとファイルの有無を差し替える。
// `$`の呼び出しに答えるときは`{ value }`で包む。
const stub = (on: On, files: Record<string, string> = {}) => {
  const ran: string[] = [];
  on("tool.call", { tool: "Bash" }, (_, e) => {
    ran.push(e.command);
    return { result: "ran" };
  });
  on("session.cwd", () => ({ value: "/work/repo/sub" }));
  on("fs.exists", (_, e) => ({ value: e.path in files }));
  on("fs.read", (_, e) => {
    const text = files[e.path];
    if (text === undefined) {
      throw new Error(`${e.path} failed: ENOENT`);
    }
    return { value: text };
  });
  return ran;
};

describe("止めたときは理由と代わりを返す", () => {
  test("find", async ($, on) => {
    const ran = stub(on);
    const result = await $.tool.call({ tool: "Bash", command: "find . -name '*.ts'" });
    expect(result.deny).toContain("`fd`");
    expect(ran).toEqual([]);
  });

  test("grepとfindを同時に", async ($, on) => {
    stub(on);
    const result = await $.tool.call({ tool: "Bash", command: "find . | xargs grep foo" });
    expect(result.deny).toContain("`fd`");
    expect(result.deny).toContain("`rg`");
  });

  test("python3", async ($, on) => {
    stub(on);
    const result = await $.tool.call({ tool: "Bash", command: "python3 -c 'print(1)'" });
    expect(result.deny).toContain("bash");
  });
});

describe("npm/npxはリポジトリのパッケージマネージャーを案内する", () => {
  test("上のフォルダのbun.lock", async ($, on) => {
    stub(on, { "/work/repo/bun.lock": "" });
    const result = await $.tool.call({ tool: "Bash", command: "npx tsc" });
    expect(result.deny).toContain("`bunx <pkg>`");
  });

  test("pnpm-lock.yaml", async ($, on) => {
    stub(on, { "/work/repo/sub/pnpm-lock.yaml": "" });
    const result = await $.tool.call({ tool: "Bash", command: "npm install" });
    expect(result.deny).toContain("`pnpm install`");
  });

  test("package.jsonのpackageManager", async ($, on) => {
    stub(on, { "/work/repo/package.json": JSON.stringify({ packageManager: "pnpm@10.0.0" }) });
    const result = await $.tool.call({ tool: "Bash", command: "npm run build" });
    expect(result.deny).toContain("`pnpm run <script>`");
  });

  test("判定できないとき", async ($, on) => {
    stub(on);
    const result = await $.tool.call({ tool: "Bash", command: "npm install" });
    expect(result.deny).toContain("bunかpnpm");
  });
});

describe("それ以外は実行する", () => {
  test("rg", async ($, on) => {
    const ran = stub(on);
    const result = await $.tool.call({ tool: "Bash", command: "rg -n foo src" });
    expect(result.deny).toBeUndefined();
    expect(ran).toEqual(["rg -n foo src"]);
  });

  test("ヒアドキュメントのコミットメッセージ", async ($, on) => {
    const ran = stub(on);
    const command = ["git commit -m \"$(cat <<'EOF'", "grep -rn foo src", "EOF", ')"'].join("\n");
    const result = await $.tool.call({ tool: "Bash", command });
    expect(result.deny).toBeUndefined();
    expect(ran).toEqual([command]);
  });
});
