import type { InputMap } from "@arcade/input";
import type { ActionName, InputMode } from "@arcade/shared";

/** 玩家信息（主站下发，游戏只读）。 */
export interface PlayerInfo {
  id: string;
  nickname: string;
  isGuest: boolean;
}

export interface CanvasInfo {
  width: number;
  height: number;
  aspect: string;
}

/** 游戏在 `game:ready` 中声明自身能力。 */
export interface Capabilities {
  gameId: string;
  version: string;
  engine: string;
  inputModes: InputMode[];
  players: number;
  supportsPause: boolean;
  supportsSave: boolean;
  supportsReplay: boolean;
  /** 是否满足确定性要求（每日挑战/回放的前提）。 */
  deterministic: boolean;
  canvas: CanvasInfo;
}

export interface SaveData {
  slot: string;
  schemaVersion: number;
  data: unknown;
  updatedAt: number;
}

export interface GameConfig {
  locale: string;
  reducedMotion: boolean;
  volume: number;
}

export interface InitPayload {
  runId: string;
  runToken: string;
  mode: "normal" | "daily";
  seed: number;
  player: PlayerInfo;
  inputMap: InputMap;
  save: SaveData | null;
  config: GameConfig;
}

export interface InitAckPayload {
  ok: boolean;
}

export interface StartPayload {
  mode: "normal" | "daily";
}

export interface PausedPayload {
  reason: string;
}

export interface OverPayload {
  runId: string;
  score: number;
  durationMs: number;
  inputMode: InputMode;
  completed: boolean;
  stats?: Record<string, number>;
}

export interface ScorePayload {
  runId: string;
  runToken: string;
  score: number;
  durationMs: number;
  inputMode: InputMode;
  seed: number;
}

export interface ScoreOkPayload {
  rank?: number;
  best?: number;
}

export interface ScoreRejectedPayload {
  reason: string;
}

export interface HeartbeatPayload {
  fps?: number;
}

export interface ExitPayload {
  reason: string;
}

export interface ErrorPayload {
  code: string;
  message: string;
  fatal: boolean;
}

export interface ToastPayload {
  text: string;
  kind: "info" | "achievement" | "coin" | "warning";
}

export interface SaveRequestPayload {
  slot: string;
  schemaVersion: number;
  data: unknown;
}

export interface SaveOkPayload {
  slot: string;
  updatedAt: number;
}

export interface SaveErrorPayload {
  code: string;
  message: string;
}

export interface ReplayInput {
  a: ActionName;
  p: "down" | "up";
}

export interface ReplayFrame {
  tick: number;
  actions: ReplayInput[];
}

export interface ReplayRecord {
  version: number;
  seed: number;
  tickRate: number;
  totalTicks: number;
  inputLog: ReplayFrame[];
  result: { score: number; checksum: string };
}

export interface ReplayPayload {
  replay: ReplayRecord;
  runId?: string;
  runToken?: string;
}

export interface ReplayPlayPayload {
  replay: ReplayRecord;
}

export interface ActionPayload {
  action: ActionName;
  phase: "down" | "up";
}

export interface ProgressPayload {
  percent: number;
}

/** 游戏 → 主站 的消息类型与负载。 */
export type GameToHostMessages = {
  "game:ready": Capabilities;
  "game:init:ack": InitAckPayload;
  "game:start": StartPayload;
  "game:paused": PausedPayload;
  "game:resume": Record<string, never>;
  "game:over": OverPayload;
  "game:score": ScorePayload;
  "game:heartbeat": HeartbeatPayload;
  "game:exit": ExitPayload;
  "game:error": ErrorPayload;
  "game:toast": ToastPayload;
  "game:save": SaveRequestPayload;
  "game:replay": ReplayPayload;
  "game:action": ActionPayload;
  "game:progress": ProgressPayload;
};

/** 主站 → 游戏 的消息类型与负载。 */
export type HostToGameMessages = {
  "host:init": InitPayload;
  "host:pause": Record<string, never>;
  "host:resume": Record<string, never>;
  "host:score:ok": ScoreOkPayload;
  "host:score:rejected": ScoreRejectedPayload;
  "host:save:ok": SaveOkPayload;
  "host:save:error": SaveErrorPayload;
  "host:replayPlay": ReplayPlayPayload;
};

export type GameToHostType = keyof GameToHostMessages & string;
export type HostToGameType = keyof HostToGameMessages & string;

export const GAME_TO_HOST_TYPES = [
  "game:ready",
  "game:init:ack",
  "game:start",
  "game:paused",
  "game:resume",
  "game:over",
  "game:score",
  "game:heartbeat",
  "game:exit",
  "game:error",
  "game:toast",
  "game:save",
  "game:replay",
  "game:action",
  "game:progress",
] as const satisfies readonly GameToHostType[];

export const HOST_TO_GAME_TYPES = [
  "host:init",
  "host:pause",
  "host:resume",
  "host:score:ok",
  "host:score:rejected",
  "host:save:ok",
  "host:save:error",
  "host:replayPlay",
] as const satisfies readonly HostToGameType[];

const GAME_TO_HOST_SET: ReadonlySet<string> = new Set(GAME_TO_HOST_TYPES);
const HOST_TO_GAME_SET: ReadonlySet<string> = new Set(HOST_TO_GAME_TYPES);

export function isGameToHostType(value: unknown): value is GameToHostType {
  return typeof value === "string" && GAME_TO_HOST_SET.has(value);
}

export function isHostToGameType(value: unknown): value is HostToGameType {
  return typeof value === "string" && HOST_TO_GAME_SET.has(value);
}
