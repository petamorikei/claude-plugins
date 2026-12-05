// Bashのコマンド文字列から、実際に起動されるプログラムを取り出す。
//
// 引用符、エスケープ、演算子（`;`、`&`、`|`、改行、`(`、`)`）、コマンド置換（`$(...)`と`` `...` ``）、
// ヒアドキュメントを区別する簡易な字句解析で、シェルの文法を完全には再現しない。
// 誤検出（実行されない文字列を止めること）を避けるため、迷う形は「起動されない」側に倒す。

type Frame = {
  words: string[];
  word: string | null;
  inDouble: boolean;
  closer: ")" | "`";
};

type Heredoc = { delimiter: string; stripTabs: boolean };

const OPERATORS = new Set([";", "&", "|", "\n", "(", ")"]);
const DELIMITER_END = new Set([" ", "\t", ";", "&", "|", "\n", "(", ")", "<", ">"]);

// コマンドを、単純コマンドごとの単語の並びに分ける。コマンド置換の中身は別の単純コマンドとして数える。
export const splitCommands = (command: string): string[][] => {
  const segments: string[][] = [];
  const stack: Frame[] = [];
  const heredocs: Heredoc[] = [];
  let words: string[] = [];
  let word: string | null = null;
  let inSingle = false;
  let inDouble = false;

  const append = (text: string) => {
    word = (word ?? "") + text;
  };
  const endWord = () => {
    if (word !== null) {
      words.push(word);
      word = null;
    }
  };
  const endSegment = () => {
    endWord();
    if (words.length > 0) {
      segments.push(words);
    }
    words = [];
  };
  const popFrame = () => {
    endSegment();
    const frame = stack.pop();
    if (frame) {
      words = frame.words;
      // 置換の結果は外側の単語の一部になる。中身は分からないので印だけ残す。
      word = `${frame.word ?? ""}$()`;
      inDouble = frame.inDouble;
    }
  };
  // ヒアドキュメントの本文を読み飛ばし、終端の行の次の位置を返す。
  const skipHeredocs = (start: number): number => {
    let position = start;
    for (const { delimiter, stripTabs } of heredocs.splice(0)) {
      while (position < command.length) {
        const lineEnd = command.indexOf("\n", position);
        const end = lineEnd === -1 ? command.length : lineEnd;
        const line = command.slice(position, end);
        position = end + 1;
        if ((stripTabs ? line.replace(/^\t+/, "") : line) === delimiter) {
          break;
        }
      }
    }
    return position;
  };
  // `<<`の後ろの終端の語を読み、読み終えた位置を返す。
  const readHeredocDelimiter = (start: number): number => {
    let position = start;
    const stripTabs = command[position] === "-";
    if (stripTabs) {
      position++;
    }
    while (command[position] === " " || command[position] === "\t") {
      position++;
    }
    let delimiter = "";
    while (position < command.length && !DELIMITER_END.has(command[position] ?? "")) {
      const char = command[position] ?? "";
      if (char !== "'" && char !== '"' && char !== "\\") {
        delimiter += char;
      }
      position++;
    }
    if (delimiter !== "") {
      heredocs.push({ delimiter, stripTabs });
    }
    return position - 1;
  };

  for (let i = 0; i < command.length; i++) {
    const char = command[i] ?? "";
    const next = command[i + 1];

    if (inSingle) {
      if (char === "'") {
        inSingle = false;
      } else {
        append(char);
      }
      continue;
    }
    if (char === "\\") {
      if (next !== undefined && next !== "\n") {
        append(next);
      }
      i++;
      continue;
    }
    const top = stack.at(-1);
    if (top && !inDouble && char === top.closer) {
      popFrame();
      continue;
    }
    if (char === "`" || (char === "$" && next === "(")) {
      stack.push({ words, word, inDouble, closer: char === "`" ? "`" : ")" });
      words = [];
      word = null;
      inDouble = false;
      if (char === "$") {
        i++;
      }
      continue;
    }
    if (inDouble) {
      if (char === '"') {
        inDouble = false;
      } else {
        append(char);
      }
      continue;
    }
    if (char === '"') {
      inDouble = true;
      append("");
      continue;
    }
    if (char === "'") {
      inSingle = true;
      append("");
      continue;
    }
    if (char === "<" && next === "<") {
      if (command[i + 2] === "<") {
        // `<<<`はヒアストリング。後ろの語は普通の引数として読む。
        endWord();
        i += 2;
        continue;
      }
      endWord();
      i = readHeredocDelimiter(i + 2);
      continue;
    }
    if (char === "\n" && heredocs.length > 0) {
      endSegment();
      i = skipHeredocs(i + 1) - 1;
      continue;
    }
    if (char === "#" && word === null) {
      // 語の先頭の`#`から行末まではコメント。
      const lineEnd = command.indexOf("\n", i);
      i = (lineEnd === -1 ? command.length : lineEnd) - 1;
      continue;
    }
    if (char === " " || char === "\t") {
      endWord();
      continue;
    }
    if (OPERATORS.has(char)) {
      endSegment();
      continue;
    }
    append(char);
  }

  while (stack.length > 0) {
    popFrame();
  }
  endSegment();
  return segments;
};

// 後ろのコマンドを起動するだけの前置き。オプション（`-`で始まる語）も読み飛ばす。
const WRAPPERS = new Set(["builtin", "command", "env", "exec", "nice", "nohup", "sudo", "time", "xargs"]);
const LOOKUP_FLAGS = new Set(["-v", "-V"]);
const SHELLS = new Set(["bash", "sh", "zsh"]);
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;
const SHELL_COMMAND_FLAG = /^-[A-Za-z]*c[A-Za-z]*$/;
const MAX_NESTING = 3;

const basename = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

// 起動されるプログラム名（パスを除いた名前）を、現れた順に返す。`bash -c '...'`の中身も調べる。
export const programsIn = (command: string, depth = 0): string[] => {
  const programs: string[] = [];
  for (const words of splitCommands(command)) {
    let index = 0;
    while (index < words.length) {
      const current = words[index] ?? "";
      if (ASSIGNMENT.test(current)) {
        index++;
        continue;
      }
      const name = basename(current);
      if (name === "command" && LOOKUP_FLAGS.has(words[index + 1] ?? "")) {
        // `command -v npm`は、コマンドがあるかを調べるだけで起動しない。
        break;
      }
      if (WRAPPERS.has(name)) {
        index++;
        while ((words[index] ?? "").startsWith("-")) {
          index++;
        }
        continue;
      }
      programs.push(name);
      if (SHELLS.has(name) && depth < MAX_NESTING) {
        const flag = words.findIndex((w, i) => i > index && SHELL_COMMAND_FLAG.test(w));
        const script = flag === -1 ? undefined : words[flag + 1];
        if (script !== undefined) {
          programs.push(...programsIn(script, depth + 1));
        }
      }
      break;
    }
  }
  return programs;
};

export type Blocked = "find" | "grep" | "npm" | "npx" | "python3";

const toBlocked = (program: string): Blocked | undefined => {
  if (program === "find" || program === "grep" || program === "npm" || program === "npx") {
    return program;
  }
  return /^python3(\.\d+)?$/.test(program) ? "python3" : undefined;
};

// 止める対象のプログラムを、重複なく現れた順に返す。
export const blockedIn = (command: string): Blocked[] => {
  const found: Blocked[] = [];
  for (const program of programsIn(command)) {
    const blocked = toBlocked(program);
    if (blocked !== undefined && !found.includes(blocked)) {
      found.push(blocked);
    }
  }
  return found;
};
