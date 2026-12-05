// voice-done: メインのターンが答えて終わったときに、完了の文を読み上げ、続けて最終回答の要約を読み上げる。
//
// このファイルはvp-reporterとvv-reporterで同じ中身にする（違いはconfig.tsに置く）。
// コミット時にprekが2つを照合する。

import type { EngineInterface, On } from "claude-code";

export type VoiceDoneConfig = {
  // 口調ファイルを出力するスクリプトの、プラグインのフォルダからの相対パス。
  profileScript: string;
  // 読み上げるコマンド。完了の文と要約が重ならないよう、再生が終わるまで戻らないか、順番待ちをするものにする。
  speakArgv: (text: string) => string[];
  // 口調ファイルに完了の文がないときに読み上げる文。
  opening: string;
};

const SUMMARY_MODEL = "haiku";
const SUMMARY_TIMEOUT_MS = 20_000;
const SPEAK_TIMEOUT_MS = 60_000;
const MAX_ANSWER_CHARS = 8_000;
const MAX_SPOKEN_CHARS = 120;

// 口調ファイルの「- 完了の文: 〜」の行。
const OPENING_LINE = /^-\s*完了の文[:：]\s*(.*?)\s*$/m;

// 口調ファイルから完了の文を取り出す。ないときはundefined。
export const openingIn = (profile: string): string | undefined => {
  const opening = profile.match(OPENING_LINE)?.[1];
  return opening === undefined || opening === "" ? undefined : opening;
};

export const buildPrompt = (tone: string, answer: string): string =>
  [
    "次の「キャラクターと口調」に従って、「最終回答」の内容を、何をしてどうなったかを伝える読み上げ文にまとめてください。",
    "",
    "条件:",
    "- 冒頭で「作業が完了した」ことは別に読み上げるので、完了した旨は繰り返さず、何をしてどうなったかだけを書く。",
    "- 1〜2文。合わせて60字以内。",
    "- 英単語や略語はカタカナか日本語に直す（例: TypeScript→タイプスクリプト、API→エーピーアイ、build→ビルド）。",
    "- コード、ファイルのパス、URL、記号、Markdownの書式を含めない。",
    "- 読み上げ文だけを出力する。前置き、説明、引用符は付けない。",
    "",
    "<キャラクターと口調>",
    tone.replace(OPENING_LINE, "").trim(),
    "</キャラクターと口調>",
    "",
    "<最終回答>",
    answer.slice(0, MAX_ANSWER_CHARS),
    "</最終回答>",
  ].join("\n");

// モデルの返答を、読み上げに渡せる1行にする。
export const toSpokenLine = (reply: string): string =>
  reply
    .trim()
    .replace(/^["「『]+|["」』]+$/g, "")
    .replace(/\s*\n+\s*/g, " ")
    .slice(0, MAX_SPOKEN_CHARS)
    .trim();

const readTone = async ($: EngineInterface, config: VoiceDoneConfig): Promise<string> => {
  try {
    const { stdout } = await $.process.run(["bash", `${$.plugin.root}/${config.profileScript}`], {
      timeoutMs: 10_000,
    });
    return stdout;
  } catch {
    return "";
  }
};

// 要約を作れなかったときは空文字列を返す。
const summarize = async ($: EngineInterface, tone: string, answer: string): Promise<string> => {
  try {
    const reply = await $.model.complete({
      model: SUMMARY_MODEL,
      prompt: buildPrompt(tone, answer),
      maxTokens: 300,
      timeoutMs: SUMMARY_TIMEOUT_MS,
    });
    return reply.isAnswered ? toSpokenLine(reply.text) : "";
  } catch {
    return "";
  }
};

const say = async ($: EngineInterface, config: VoiceDoneConfig, text: string): Promise<void> => {
  try {
    await $.process.run(config.speakArgv(text), { timeoutMs: SPEAK_TIMEOUT_MS });
  } catch {
    // 読み上げのコマンドがない、失敗したなどは無視する（会話には影響させない）。
  }
};

const speak = async ($: EngineInterface, config: VoiceDoneConfig, answer: string): Promise<void> => {
  const tone = await readTone($, config);
  // 要約を作っている間に完了の文を読み上げ、要約ができるまでの時間を埋める。
  const summary = summarize($, tone, answer);
  await say($, config, openingIn(tone) ?? config.opening);
  const line = await summary;
  if (line !== "") {
    await say($, config, line);
  }
};

export const registerVoiceDone = (on: On, config: VoiceDoneConfig): void => {
  on("turn.complete", async ($, e, next) => {
    const result = await next(e);
    // メインのターンが答えて終わったときだけ。中断、拒否、エラー、サブエージェントやチームメイトのターンは読まない。
    if (e.reason !== "answer" || e.agentId !== undefined || e.answer.trim() === "") {
      return result;
    }
    // ターンの終わりを遅らせないよう、読み上げはタイマーから後で実行する。
    $.clock.after(0, () => {
      void speak($, config, e.answer);
    });
    return result;
  });
};
