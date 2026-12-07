import type { ActionName } from "@arcade/shared";

import { normalizeAxis } from "./math";

/** 某一帧的输入快照。 */
export interface ActionFrame {
  /** 当前按住的动作（多来源合并）。 */
  held: ReadonlySet<ActionName>;
  /** 自上次 consume 以来刚按下的动作。 */
  justPressed: ReadonlySet<ActionName>;
  /** 自上次 consume 以来刚松开的动作。 */
  justReleased: ReadonlySet<ActionName>;
  /** 合并后的摇杆/方向轴，长度 ≤ 1。 */
  axis: { x: number; y: number };
}

/**
 * 合并多个输入来源（键盘、手柄、触屏）并按动作去重。
 * 边沿（justPressed/justReleased）基于合并后的状态计算，
 * 因此「键盘和手柄同时按住跳跃」时松开其一不会产生松开边沿。
 */
export class ActionTracker {
  private readonly sources = new Map<string, ReadonlySet<ActionName>>();
  private readonly held = new Set<ActionName>();
  private readonly pressed = new Set<ActionName>();
  private readonly released = new Set<ActionName>();
  private axisValue: { x: number; y: number } = { x: 0, y: 0 };

  /** 设置某个来源当前按住的全部动作。 */
  setSource(source: string, actions: Iterable<ActionName>): void {
    this.sources.set(source, new Set(actions));
    this.recompute();
  }

  /** 移除某个来源（如手柄断开）。 */
  clearSource(source: string): void {
    if (this.sources.delete(source)) {
      this.recompute();
    }
  }

  clearAll(): void {
    this.sources.clear();
    this.recompute();
    this.axisValue = { x: 0, y: 0 };
  }

  setAxis(x: number, y: number): void {
    this.axisValue = normalizeAxis(x, y);
  }

  isHeld(action: ActionName): boolean {
    return this.held.has(action);
  }

  /** 取走当前帧快照，并清空边沿。 */
  consume(): ActionFrame {
    const frame: ActionFrame = {
      held: new Set(this.held),
      justPressed: new Set(this.pressed),
      justReleased: new Set(this.released),
      axis: { ...this.axisValue },
    };

    this.pressed.clear();
    this.released.clear();
    return frame;
  }

  private recompute(): void {
    const union = new Set<ActionName>();
    for (const actions of this.sources.values()) {
      for (const action of actions) {
        union.add(action);
      }
    }

    for (const action of union) {
      if (!this.held.has(action)) {
        this.held.add(action);
        this.pressed.add(action);
      }
    }

    for (const action of this.held) {
      if (!union.has(action)) {
        this.held.delete(action);
        this.released.add(action);
      }
    }
  }
}
