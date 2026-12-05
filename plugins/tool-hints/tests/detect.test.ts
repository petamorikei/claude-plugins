import { describe, expect, test } from "claude-code/testing";
import { blockedIn, programsIn } from "../hooks/detect";

describe("止める対象を見つける", () => {
  const cases: [string, string[]][] = [
    ["find . -name '*.ts'", ["find"]],
    ["grep -rn foo src", ["grep"]],
    ["npm install", ["npm"]],
    ["npx tsc", ["npx"]],
    ["python3 -c 'print(1)'", ["python3"]],
    ["python3.12 script.py", ["python3"]],
    ["cat a.txt | grep foo", ["grep"]],
    ["ls && find . || echo ng", ["find"]],
    ["cd sub; npm run build", ["npm"]],
    ["FOO=1 grep x", ["grep"]],
    ["env -i FOO=1 grep x", ["grep"]],
    ["/usr/bin/find .", ["find"]],
    ["fd -e ts | xargs grep foo", ["grep"]],
    ["echo $(grep -c x a.txt)", ["grep"]],
    ["echo `find .`", ["find"]],
    ['echo "$(npx foo)"', ["npx"]],
    ["bash -c 'grep x a.txt'", ["grep"]],
    ['sh -lc "find . -type f"', ["find"]],
    ["(cd sub && npm test)", ["npm"]],
    ["grep a b; find .; grep c d", ["grep", "find"]],
  ];
  for (const [command, expected] of cases) {
    test(command, () => {
      expect(blockedIn(command)).toEqual(expected);
    });
  }
});

describe("実行されない文字列は止めない", () => {
  const cases: string[] = [
    "git grep foo",
    "rg -n 'grep|find' src",
    "fd find",
    'echo "grep foo; find ."',
    "echo 'npm install && python3 x'",
    "echo grep\\ foo",
    "bun run typecheck",
    "pnpm dlx create-vite",
    "mise exec -- prek install",
    "# grep foo",
    "ls # ; grep foo",
    "python main.py",
    "command -v python3",
    "command -V npm",
    "X=$(command -v find) && echo $X",
    "if command -v npx >/dev/null; then echo yes; fi",
  ];
  for (const command of cases) {
    test(command, () => {
      expect(blockedIn(command)).toEqual([]);
    });
  }
});

describe("ヒアドキュメントの本文は止めない", () => {
  test("コミットメッセージの中の語", () => {
    const command = ["git commit -m \"$(cat <<'EOF'", "grep -rn foo src", "find . -name x", "EOF", ')"'].join("\n");
    expect(blockedIn(command)).toEqual([]);
  });

  test("<<-でタブを除いた終端", () => {
    const command = ["cat <<-END > notes.txt", "\tnpm install", "\tEND", "ls"].join("\n");
    expect(blockedIn(command)).toEqual([]);
  });

  test("本文の後ろのコマンドは止める", () => {
    const command = ["cat <<EOF", "text", "EOF", "grep x a.txt"].join("\n");
    expect(blockedIn(command)).toEqual(["grep"]);
  });

  test("<<<（ヒアストリング）の後ろの行は読み飛ばさない", () => {
    const command = ["wc -l <<< 'text'", "find . -name x"].join("\n");
    expect(blockedIn(command)).toEqual(["find"]);
  });

  test("<<<で渡した文字列そのものは止めない", () => {
    expect(blockedIn("cat <<< 'grep foo'")).toEqual([]);
  });
});

describe("コマンドの存在確認の後ろは止める", () => {
  test("command -vの後に実行する", () => {
    expect(blockedIn("command -v npm && npm install")).toEqual(["npm"]);
  });

  test("-v以外のcommandは前置きとして扱う", () => {
    expect(blockedIn("command grep foo")).toEqual(["grep"]);
  });
});

describe("プログラム名の取り出し", () => {
  test("前置きとオプションを読み飛ばす", () => {
    expect(programsIn("sudo -E nohup time make")).toEqual(["make"]);
  });

  test("シェルの中身も調べる", () => {
    expect(programsIn("bash -c 'ls | wc -l'")).toEqual(["bash", "ls", "wc"]);
  });
});
