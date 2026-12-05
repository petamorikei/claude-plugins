// このファイルはvp-reporterとvv-reporterで同じ中身にする（違いはhooks/config.tsに置く）。

import type { ModelCompleteResult, On, ProcessRunResult, TurnCompleteInput } from "claude-code";
import { describe, expect, mock, test } from "claude-code/testing";
import { config } from "../hooks/config";
import { buildPrompt, composeLine, toSpokenLine } from "../hooks/voice-done";

type World = {
  prompts: string[];
  spoken: string[][];
  // 読み上げはタイマーから後で実行されるので、時計を進めて終わるまで待つ。
  settle: () => Promise<void>;
};

const ran = (stdout: string): ProcessRunResult => ({
  exitCode: 0,
  stdout,
  stderr: "",
  isStdoutTruncated: false,
  isStderrTruncated: false,
});

const answered = (text: string): ModelCompleteResult => ({
  isAnswered: true,
  text,
  usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
  model: "haiku",
});

const EMPTY_REPLY: ModelCompleteResult = {
  isAnswered: false,
  reason: "empty-reply",
  usage: { input_tokens: 1, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
};

// テストの`on`はすべてのプラグインの下に入る。`$`の呼び出しに答えるときは`{ value }`で包む。
const stub = (
  on: On,
  reply: ModelCompleteResult = answered("「テストを五十件実行して、すべて合格したわよ」"),
): World => {
  const clock = mock.clock(on);
  const world: World = { prompts: [], spoken: [], settle: () => clock.advance(10) };
  on("turn.complete", (_, e) => ({ text: e.answer }));
  on("process.run", (_, e) => {
    if (e.argv[0] === "bash") {
      return { value: ran("口調: 〜わよ") };
    }
    world.spoken.push([...e.argv]);
    return { value: ran("") };
  });
  on("model.complete", (_, e) => {
    world.prompts.push(typeof e.prompt === "string" ? e.prompt : "");
    return { value: reply };
  });
  return world;
};

const turn = (overrides: Partial<TurnCompleteInput> = {}): TurnCompleteInput =>
  ({
    answer: "テストを50件実行し、すべて合格しました。",
    durationMs: 1000,
    isAborted: false,
    turnId: "turn-1",
    reason: "answer",
    ...overrides,
  }) as TurnCompleteInput;

describe("メインのターンが答えて終わったら読み上げる", () => {
  test("完了の文に続けて要約を読み上げる", async ($, on) => {
    const world = stub(on);
    const result = await $.turn.complete(turn());
    await world.settle();

    expect(result.text).toBe("テストを50件実行し、すべて合格しました。");
    expect(world.prompts).toHaveLength(1);
    expect(world.prompts[0]).toContain("口調: 〜わよ");
    expect(world.prompts[0]).toContain("テストを50件実行し");
    expect(world.spoken).toEqual([config.speakArgv(`${config.opening}。テストを五十件実行して、すべて合格したわよ`)]);
  });

  test("要約を作れなければ完了の文だけを読み上げる", async ($, on) => {
    const world = stub(on, EMPTY_REPLY);
    await $.turn.complete(turn());
    await world.settle();

    expect(world.spoken).toEqual([config.speakArgv(config.opening)]);
  });
});

describe("それ以外のターンは読み上げない", () => {
  const cases: [string, Partial<TurnCompleteInput>][] = [
    ["中断", { reason: "aborted", isAborted: true }],
    ["エラー", { reason: "error" }],
    ["拒否", { reason: "refusal" }],
    ["サブエージェント", { agentId: "agent-1" }],
    ["空の回答", { answer: "  " }],
  ];
  for (const [name, overrides] of cases) {
    test(name, async ($, on) => {
      const world = stub(on);
      await $.turn.complete(turn(overrides));
      await world.settle();

      expect(world.prompts).toEqual([]);
      expect(world.spoken).toEqual([]);
    });
  }
});

describe("読み上げ文の整形", () => {
  test("完了の文と要約を句点でつなぐ", () => {
    expect(composeLine("作業が完了したわよ", "ビルドが通ったわよ")).toBe("作業が完了したわよ。ビルドが通ったわよ");
    expect(composeLine("作業が完了したわよ", "")).toBe("作業が完了したわよ");
  });

  test("引用符と改行を取り除く", () => {
    expect(toSpokenLine("「ビルドが完了したわよ。\n型エラーはなかったわ」\n")).toBe(
      "ビルドが完了したわよ。 型エラーはなかったわ",
    );
  });

  test("長すぎる回答は切り詰めてから渡す", () => {
    const prompt = buildPrompt("口調", "あ".repeat(10_000));
    expect(prompt.length).toBeLessThan(9_000);
  });
});
