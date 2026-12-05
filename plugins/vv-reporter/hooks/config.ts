import type { VoiceDoneConfig } from "./voice-done";

export const config: VoiceDoneConfig = {
  profileScript: "skills/vv-reporter/scripts/voice-profile.sh",
  speakArgv: (text) => ["vvsay", "--bg", "--queue", text],
  fallback: "作業が完了しました",
};
