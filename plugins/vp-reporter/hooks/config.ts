import type { VoiceDoneConfig } from "./voice-done";

export const config: VoiceDoneConfig = {
  profileScript: "skills/vp-reporter/scripts/voice-profile.sh",
  speakArgv: (text) => ["vpsay", "--bg", "--queue", text],
  opening: "作業が完了しました。結果を報告します",
};
