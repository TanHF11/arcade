/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 生产构建时的游戏根路径，如 `/arcade/`。 */
  readonly VITE_GAMES_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
