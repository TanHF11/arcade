export * from "./calendar.js";

/** 协议版本，破坏性变更时 +1。 */
export const PROTOCOL_VERSION = 1 as const;

/** 玩家当前使用的输入方式。 */
export type InputMode = "keyboard" | "mouse" | "touch" | "gamepad";

/** 标准动作集。游戏只消费动作，不直接消费物理按键。 */
export const ACTIONS = [
  "confirm",
  "cancel",
  "pause",
  "up",
  "down",
  "left",
  "right",
  "jump",
  "attack",
  "special",
  "dash",
  "menu",
  "restart",
] as const;

export type ActionName = (typeof ACTIONS)[number];

const ACTION_SET: ReadonlySet<string> = new Set(ACTIONS);

const INPUT_MODES: ReadonlySet<string> = new Set<InputMode>([
  "keyboard",
  "mouse",
  "touch",
  "gamepad",
]);

export function isInputMode(value: unknown): value is InputMode {
  return typeof value === "string" && INPUT_MODES.has(value);
}

export function isActionName(value: unknown): value is ActionName {
  return typeof value === "string" && ACTION_SET.has(value);
}
