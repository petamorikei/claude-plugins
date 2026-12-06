// linear-bandが$.stateに置く値の型。

// 帯に表示する課題。
export type Issue = {
  // 課題ID（例: DEV-195）。
  id: string;
  title: string;
  // ステータスの名前（例: In Progress）。
  status: string;
  url: string;
};

declare module "claude-code" {
  interface PluginState {
    "linear-band": { issue: Issue | null };
  }
}
