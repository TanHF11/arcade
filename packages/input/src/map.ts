import { isActionName, type ActionName } from "@arcade/shared";

import { DEFAULT_DEADZONE } from "./math";

export interface GamepadButtonBinding {
  /** 标准 mapping 下的按钮索引。 */
  buttons?: number[];
}

export interface GamepadAxisBinding {
  index: number;
  direction: 1 | -1;
}

export interface TouchZoneBinding {
  zone: "left" | "right" | "bottom";
}

/** 单个动作到物理输入的映射。 */
export interface ActionBinding {
  /** KeyboardEvent.code 列表，如 ["KeyW", "ArrowUp"]。 */
  keys?: string[];
  gamepad?: GamepadButtonBinding & { axes?: GamepadAxisBinding[] };
  touch?: TouchZoneBinding[];
}

/** 动作映射表，由主站下发或玩家自定义。 */
export interface InputMap {
  actions: Record<string, ActionBinding>;
  /** 手柄摇杆死区，0–1。 */
  deadzone: number;
}

/** 默认键位：WASD/方向键移动，空格跳，K 攻击。 */
export const DEFAULT_INPUT_MAP: InputMap = {
  deadzone: DEFAULT_DEADZONE,
  actions: {
    up: {
      keys: ["ArrowUp", "KeyW"],
      gamepad: { buttons: [12], axes: [{ index: 1, direction: -1 }] },
    },
    down: {
      keys: ["ArrowDown", "KeyS"],
      gamepad: { buttons: [13], axes: [{ index: 1, direction: 1 }] },
    },
    left: {
      keys: ["ArrowLeft", "KeyA"],
      gamepad: { buttons: [14], axes: [{ index: 0, direction: -1 }] },
    },
    right: {
      keys: ["ArrowRight", "KeyD"],
      gamepad: { buttons: [15], axes: [{ index: 0, direction: 1 }] },
    },
    jump: { keys: ["Space", "KeyJ"], gamepad: { buttons: [0] } },
    attack: { keys: ["KeyK"], gamepad: { buttons: [2] } },
    special: { keys: ["KeyL"], gamepad: { buttons: [3] } },
    dash: { keys: ["ShiftLeft"], gamepad: { buttons: [1] } },
    confirm: { keys: ["Enter", "Space"], gamepad: { buttons: [0] } },
    cancel: { keys: ["Escape"], gamepad: { buttons: [1] } },
    pause: { keys: ["Escape", "KeyP"], gamepad: { buttons: [9] } },
    menu: { keys: ["Tab"], gamepad: { buttons: [8] } },
    restart: { keys: ["KeyR"], gamepad: { buttons: [8] } },
  },
};

/** 把 KeyboardEvent.code 解析为动作；未映射返回 null。 */
export function resolveAction(
  code: string,
  map: InputMap = DEFAULT_INPUT_MAP,
): ActionName | null {
  for (const [action, binding] of Object.entries(map.actions)) {
    if (binding.keys?.includes(code) === true && isActionName(action)) {
      return action;
    }
  }
  return null;
}
