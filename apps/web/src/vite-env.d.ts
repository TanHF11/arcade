/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 生产构建时的游戏根路径，如 `/arcade/`。 */
  readonly VITE_GAMES_BASE?: string;
  /** 排行榜 API 根地址；未配置时排行榜降级为本地模式。 */
  readonly VITE_LEADERBOARD_API?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
