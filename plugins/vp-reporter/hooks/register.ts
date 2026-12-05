// このファイルはvp-reporterとvv-reporterで同じ中身にする（違いはconfig.tsに置く）。

import type { Register } from "claude-code";
import { config } from "./config";
import { registerVoiceDone } from "./voice-done";

export const register: Register = (on) => {
  registerVoiceDone(on, config);
};
