import { isActionName, type ActionName } from "@arcade/shared";

import type { InputMap } from "./map";
import { applyDeadzone, normalizeAxis } from "./math";

export interface GamepadState {
  actions: Set<ActionName>;
  axis: { x: number; y: number };
}

/**
 * 读取一个手柄并解析为动作集合与摇杆轴。
 * 纯函数，便于在无 DOM 环境下测试。
 */
export function readGamepadState(gamepad: Gamepad, map: InputMap): GamepadState {
  const actions = new Set<ActionName>();

  for (const [name, binding] of Object.entries(map.actions)) {
    if (!isActionName(name)) {
      continue;
    }

    const gamepadBinding = binding.gamepad;
    if (gamepadBinding === undefined) {
      continue;
    }

    const buttonActive = (gamepadBinding.buttons ?? []).some(
      (index) => gamepad.buttons[index]?.pressed === true,
    );

    const axisActive = (gamepadBinding.axes ?? []).some((axis) => {
      const value = applyDeadzone(gamepad.axes[axis.index] ?? 0, map.deadzone);
      return axis.direction === 1 ? value > 0.5 : value < -0.5;
    });

    if (buttonActive || axisActive) {
      actions.add(name);
    }
  }

  const x = applyDeadzone(gamepad.axes[0] ?? 0, map.deadzone);
  const y = applyDeadzone(gamepad.axes[1] ?? 0, map.deadzone);

  return { actions, axis: normalizeAxis(x, y) };
}
