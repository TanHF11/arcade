import { isActionName, type ActionName } from "@arcade/shared";

import { readGamepadState } from "./gamepad";
import { resolveAction, type InputMap } from "./map";
import { ActionTracker } from "./tracker";

export type InputSource = "keyboard" | "touch" | "gamepad";

export interface InputOptions {
  /** 动作映射，通常来自主站下发的 `host:init`。 */
  map: InputMap;
  /** 键盘事件目标，默认全局 window。 */
  keyboardTarget?: Window;
  /** 触屏虚拟按键的根节点（含 `[data-action]` 子元素）。 */
  touchRoot?: EventTarget | null;
  /** 手柄来源，默认 navigator.getGamepads。 */
  getGamepads?: () => readonly (Gamepad | null)[];
}

export interface InputController {
  readonly tracker: ActionTracker;
  /** 最近一次产生输入的来源，用于排行榜标记输入方式。 */
  readonly lastSource: InputSource | null;
  start(): void;
  stop(): void;
  /** 每帧调用，刷新手柄状态。 */
  poll(): void;
}

/**
 * 创建输入控制器：键盘、手柄、触屏三路输入统一映射为动作。
 *
 * 用法：`start()` 一次，游戏循环里每帧 `poll()` 后 `tracker.consume()`。
 */
export function createInput(options: InputOptions): InputController {
  const { map, keyboardTarget, touchRoot, getGamepads } = options;
  const tracker = new ActionTracker();

  const keyboardCodes = new Map<string, ActionName>();
  const keyboardCounts = new Map<ActionName, number>();
  const touchCounts = new Map<ActionName, number>();
  const activePointers = new Map<number, ActionName>();

  let started = false;
  let lastSource: InputSource | null = null;

  const syncKeyboard = (): void => {
    tracker.setSource("keyboard", keyboardCounts.keys());
  };

  const syncTouch = (): void => {
    tracker.setSource("touch", touchCounts.keys());
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat || keyboardCodes.has(event.code)) {
      return;
    }

    const action = resolveAction(event.code, map);
    if (action === null) {
      return;
    }

    keyboardCodes.set(event.code, action);
    keyboardCounts.set(action, (keyboardCounts.get(action) ?? 0) + 1);
    lastSource = "keyboard";
    syncKeyboard();
    event.preventDefault();
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    const action = keyboardCodes.get(event.code);
    if (action === undefined) {
      return;
    }

    keyboardCodes.delete(event.code);
    const next = (keyboardCounts.get(action) ?? 0) - 1;
    if (next <= 0) {
      keyboardCounts.delete(action);
    } else {
      keyboardCounts.set(action, next);
    }
    syncKeyboard();
    event.preventDefault();
  };

  const onBlur = (): void => {
    keyboardCodes.clear();
    keyboardCounts.clear();
    syncKeyboard();
  };

  const findTouchAction = (
    event: Event,
  ): { element: Element; action: ActionName } | null => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return null;
    }

    const element = target.closest("[data-action]");
    if (element === null) {
      return null;
    }

    const action = element.getAttribute("data-action");
    return action !== null && isActionName(action) ? { element, action } : null;
  };

  const onPointerDown = (event: PointerEvent): void => {
    const hit = findTouchAction(event);
    if (hit === null || activePointers.has(event.pointerId)) {
      return;
    }

    hit.element.setPointerCapture?.(event.pointerId);
    activePointers.set(event.pointerId, hit.action);
    touchCounts.set(hit.action, (touchCounts.get(hit.action) ?? 0) + 1);
    lastSource = "touch";
    syncTouch();
    event.preventDefault();
  };

  const releasePointer = (event: PointerEvent): void => {
    const action = activePointers.get(event.pointerId);
    if (action === undefined) {
      return;
    }

    activePointers.delete(event.pointerId);
    const next = (touchCounts.get(action) ?? 0) - 1;
    if (next <= 0) {
      touchCounts.delete(action);
    } else {
      touchCounts.set(action, next);
    }
    syncTouch();
  };

  return {
    tracker,

    get lastSource(): InputSource | null {
      return lastSource;
    },

    start(): void {
      if (started) {
        return;
      }
      started = true;

      const target = keyboardTarget ?? window;
      target.addEventListener("keydown", onKeyDown);
      target.addEventListener("keyup", onKeyUp);
      target.addEventListener("blur", onBlur);

      if (touchRoot !== null && touchRoot !== undefined) {
        touchRoot.addEventListener("pointerdown", onPointerDown as EventListener);
        touchRoot.addEventListener("pointerup", releasePointer as EventListener);
        touchRoot.addEventListener("pointercancel", releasePointer as EventListener);
      }
    },

    stop(): void {
      if (!started) {
        return;
      }
      started = false;

      const target = keyboardTarget ?? window;
      target.removeEventListener("keydown", onKeyDown);
      target.removeEventListener("keyup", onKeyUp);
      target.removeEventListener("blur", onBlur);

      if (touchRoot !== null && touchRoot !== undefined) {
        touchRoot.removeEventListener("pointerdown", onPointerDown as EventListener);
        touchRoot.removeEventListener("pointerup", releasePointer as EventListener);
        touchRoot.removeEventListener("pointercancel", releasePointer as EventListener);
      }

      keyboardCodes.clear();
      keyboardCounts.clear();
      touchCounts.clear();
      activePointers.clear();
      lastSource = null;
      tracker.clearAll();
    },

    poll(): void {
      const pads = (getGamepads ?? (() => navigator.getGamepads()))();
      const gamepad = pads.find(
        (candidate): candidate is Gamepad => candidate !== null && candidate.connected,
      );

      if (gamepad === undefined) {
        tracker.setSource("gamepad", []);
        tracker.setAxis(0, 0);
        return;
      }

      const state = readGamepadState(gamepad, map);
      if (state.actions.size > 0 || state.axis.x !== 0 || state.axis.y !== 0) {
        lastSource = "gamepad";
      }
      tracker.setSource("gamepad", state.actions);
      tracker.setAxis(state.axis.x, state.axis.y);
    },
  };
}
