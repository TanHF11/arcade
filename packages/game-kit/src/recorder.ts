import type { ActionName } from "@arcade/shared";

export interface RecordedAction {
  a: ActionName;
  p: "down" | "up";
}

export interface InputLogFrame {
  tick: number;
  actions: RecordedAction[];
}

/**
 * 按 tick 记录输入边沿，用于确定性回放。
 * 只记录 down/up 变化，不记录渲染帧，体积很小。
 */
export class InputRecorder {
  private readonly frames: InputLogFrame[] = [];
  private readonly capacity: number;

  constructor(capacity = 60 * 60 * 10) {
    this.capacity = capacity;
  }

  record(
    tick: number,
    justPressed: Iterable<ActionName>,
    justReleased: Iterable<ActionName>,
  ): void {
    const actions: RecordedAction[] = [];
    for (const action of justPressed) {
      actions.push({ a: action, p: "down" });
    }
    for (const action of justReleased) {
      actions.push({ a: action, p: "up" });
    }

    if (actions.length === 0 || this.frames.length >= this.capacity) {
      return;
    }

    this.frames.push({ tick, actions });
  }

  /** 返回深拷贝后的输入日志。 */
  toLog(): InputLogFrame[] {
    return this.frames.map((frame) => ({
      tick: frame.tick,
      actions: frame.actions.map((action) => ({ ...action })),
    }));
  }

  get size(): number {
    return this.frames.length;
  }

  clear(): void {
    this.frames.length = 0;
  }
}
