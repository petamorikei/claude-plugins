import type { VoiceDoneConfig } from "./voice-done";

export const config: VoiceDoneConfig = {
  profileScript: "skills/vp-reporter/scripts/voice-profile.sh",
  speakArgv: (text) => ["vpsay", "--bg", text],
  fallback: "作業が完了したわよ",
};
