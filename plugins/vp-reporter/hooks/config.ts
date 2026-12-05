import type { VoiceDoneConfig } from "./voice-done";

export const config: VoiceDoneConfig = {
  profileScript: "skills/vp-reporter/scripts/voice-profile.sh",
  // vpsayにはまだ順番待ち（vvsayの--queue）がないので、--bgを付けずに再生が終わるまで待つ。
  // 読み上げはターンが終わった後なので、待っても会話は止まらない。
  speakArgv: (text) => ["vpsay", text],
  opening: "作業が完了しました。結果を報告します",
};
