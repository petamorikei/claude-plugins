import type { EngineInterface, Register } from "claude-code";
import { type Blocked, blockedIn } from "./detect";

type PackageManager = "bun" | "pnpm";

const LOCKFILES: readonly [string, PackageManager][] = [
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["pnpm-lock.yaml", "pnpm"],
];
const MAX_DEPTH = 32;

const parentOf = (dir: string): string => dir.replace(/\/[^/]*$/, "") || "/";

const exists = (engine: EngineInterface, path: string): Promise<boolean> => engine.fs.exists(path).catch(() => false);

const packageManagerField = async (engine: EngineInterface, path: string): Promise<PackageManager | undefined> => {
  try {
    const parsed: unknown = JSON.parse(await engine.fs.read(path));
    if (typeof parsed !== "object" || parsed === null || !("packageManager" in parsed)) {
      return undefined;
    }
    const name = String(parsed.packageManager).split("@")[0];
    return name === "bun" || name === "pnpm" ? name : undefined;
  } catch {
    return undefined;
  }
};

// 作業フォルダから上にたどり、そのリポジトリが使っているパッケージマネージャーを判定する。
const detectPackageManager = async (engine: EngineInterface): Promise<PackageManager | undefined> => {
  let dir = await engine.session.cwd();
  for (let depth = 0; depth < MAX_DEPTH; depth++) {
    for (const [file, manager] of LOCKFILES) {
      if (await exists(engine, `${dir}/${file}`)) {
        return manager;
      }
    }
    const manifest = `${dir}/package.json`;
    if (await exists(engine, manifest)) {
      const manager = await packageManagerField(engine, manifest);
      if (manager !== undefined) {
        return manager;
      }
    }
    if (dir === "/") {
      break;
    }
    dir = parentOf(dir);
  }
  return undefined;
};

const PACKAGE_MANAGER_HINTS: Record<PackageManager, string> = {
  bun: "このリポジトリはbunを使っています。`npm install`は`bun install`、`npm run <script>`は`bun run <script>`、`npx <pkg>`は`bunx <pkg>`を使ってください。",
  pnpm: "このリポジトリはpnpmを使っています。`npm install`は`pnpm install`、`npm run <script>`は`pnpm run <script>`、`npx <pkg>`は`pnpm dlx <pkg>`（インストール済みのものは`pnpm exec`）を使ってください。",
};
const UNKNOWN_PACKAGE_MANAGER_HINT =
  "bunかpnpmのうち、このリポジトリで使っている方を確認して使ってください（`bun.lock`、`pnpm-lock.yaml`、`package.json`の`packageManager`で分かります）。";

const hintFor = (blocked: Blocked, manager: PackageManager | undefined): string => {
  switch (blocked) {
    case "find":
      return "`find`は使えません。代わりに`fd`を使ってください（例: `fd -e ts`、`fd -t f <名前> <フォルダ>`）。";
    case "grep":
      return "`grep`は使えません。代わりに`rg`を使ってください（例: `rg -n <パターン> <パス>`）。正規表現の方言やオプションの意味が少し違う点に注意してください。";
    case "npm":
    case "npx":
      return `\`${blocked}\`は使えません。${manager === undefined ? UNKNOWN_PACKAGE_MANAGER_HINT : PACKAGE_MANAGER_HINTS[manager]}`;
    case "python3":
      return "`python3`は使えません。決まった代わりはないので、用途に応じてbashやTypeScript（bunで実行）など別の手段で書いてください。";
  }
};

export const register: Register = (on) => {
  on("tool.call", { tool: "Bash" }, async ($, e, next) => {
    const blocked = blockedIn(e.command);
    if (blocked.length === 0) {
      return next(e);
    }
    const manager = blocked.includes("npm") || blocked.includes("npx") ? await detectPackageManager($) : undefined;
    const hints = blocked.map((b) => `- ${hintFor(b, manager)}`);
    return { deny: [`${$.plugin.name}: このコマンドは実行していません。`, ...hints].join("\n") };
  })
    // 判定に失敗したときは素通りさせる。permissions.denyが最後の砦として残っている。
    .catch((_$, e, next) => next(e));
};
