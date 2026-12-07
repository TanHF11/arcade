import { isActionName, type ActionName } from "@arcade/shared";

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
  deadzone: 0.25,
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

const DEFAULT_DEADZONE = DEFAULT_INPUT_MAP.deadzone;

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

/** 对单轴应用死区：绝对值低于死区归零，否则线性缩放。 */
export function applyDeadzone(value: number, deadzone: number = DEFAULT_DEADZONE): number {
  const threshold = Math.min(Math.max(deadzone, 0), 1);
  if (Math.abs(value) <= threshold) {
    return 0;
  }
  const sign = value < 0 ? -1 : 1;
  const scaled = (Math.abs(value) - threshold) / (1 - threshold);
  return sign * Math.min(scaled, 1);
}

/** 归一化双轴输入，保留方向并限制长度为 1。 */
export function normalizeAxis(x: number, y: number): { x: number; y: number } {
  const length = Math.hypot(x, y);
  if (length <= 1) {
    return { x, y };
  }
  return { x: x / length, y: y / length };
}
