/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 生产构建时的游戏根路径，如 `/arcade/`。 */
  readonly VITE_GAMES_BASE?: string;
  /** API 根地址（账号 + 排行榜）；未配置时降级为本地模式。 */
  readonly VITE_API_BASE?: string;
  /** 兼容旧配置：排行榜 API 根地址。 */
  readonly VITE_LEADERBOARD_API?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
