import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export type MemoryStatus = "running" | "over";

export interface MemorySnapshot {
  tick: number;
  status: MemoryStatus;
  won: boolean;
  score: number;
  moves: number;
  cards: number[];
  matched: boolean[];
  flipped: number[];
  cursor: { x: number; y: number };
  lockTimer: number;
}

const SIZE = 4;
const PAIRS = 8;

/** 记忆翻牌：每轮翻两张，配对成功得分，全部配对后结束。 */
export class MemoryGame {
  private rng: Rng;
  private currentTick = 0;
  private currentStatus: MemoryStatus = "running";
  private currentScore = 0;
  private moves = 0;
  private axisLocked = false;
  private cards: number[] = [];
  private matched: boolean[] = [];
  private flipped: number[] = [];
  private cursor = { x: 0, y: 0 };
  private lockTimer = 0;

  constructor(seed: number) {
    this.rng = createRng(seed);
    this.resetState();
  }

  get tick(): number {
    return this.currentTick;
  }

  get score(): number {
    return this.currentScore;
  }

  get isOver(): boolean {
    return this.currentStatus === "over";
  }

  reset(seed: number): void {
    this.rng = createRng(seed);
    this.resetState();
  }

  step(frame: ActionFrame): void {
    if (this.currentStatus === "over") {
      return;
    }
    this.currentTick += 1;

    if (this.lockTimer > 0) {
      this.lockTimer -= 1;
      if (this.lockTimer === 0) {
        this.flipped = [];
      }
      return;
    }

    this.moveCursor(frame);
    if (frame.justPressed.has("attack") || frame.justPressed.has("jump")) {
      this.reveal();
    }
  }

  snapshot(): MemorySnapshot {
    return {
      tick: this.currentTick,
      status: this.currentStatus,
      won: this.currentStatus === "over" && this.matched.every(Boolean),
      score: this.currentScore,
      moves: this.moves,
      cards: [...this.cards],
      matched: [...this.matched],
      flipped: [...this.flipped],
      cursor: { ...this.cursor },
      lockTimer: this.lockTimer,
    };
  }

  private resetState(): void {
    this.currentTick = 0;
    this.currentStatus = "running";
    this.currentScore = 0;
    this.moves = 0;
    this.axisLocked = false;
    this.cursor = { x: 0, y: 0 };
    this.flipped = [];
    this.lockTimer = 0;

    this.cards = [];
    for (let value = 1; value <= PAIRS; value += 1) {
      this.cards.push(value, value);
    }
    for (let index = this.cards.length - 1; index > 0; index -= 1) {
      const swap = this.rng.int(0, index);
      const temporary = this.cards[index] ?? 0;
      this.cards[index] = this.cards[swap] ?? 0;
      this.cards[swap] = temporary;
    }
    this.matched = Array.from({ length: SIZE * SIZE }, () => false);
  }

  private moveCursor(frame: ActionFrame): void {
    let dx = 0;
    let dy = 0;

    if (frame.justPressed.has("left")) {
      dx = -1;
    } else if (frame.justPressed.has("right")) {
      dx = 1;
    } else if (frame.justPressed.has("up")) {
      dy = -1;
    } else if (frame.justPressed.has("down")) {
      dy = 1;
    } else {
      const magnitude = Math.hypot(frame.axis.x, frame.axis.y);
      if (magnitude < 0.35) {
        this.axisLocked = false;
        return;
      }
      if (this.axisLocked) {
        return;
      }
      this.axisLocked = true;
      if (Math.abs(frame.axis.x) >= Math.abs(frame.axis.y)) {
        dx = frame.axis.x > 0 ? 1 : -1;
      } else {
        dy = frame.axis.y > 0 ? 1 : -1;
      }
    }

    this.cursor.x = Math.max(0, Math.min(SIZE - 1, this.cursor.x + dx));
    this.cursor.y = Math.max(0, Math.min(SIZE - 1, this.cursor.y + dy));
  }

  private reveal(): void {
    const index = this.cursor.y * SIZE + this.cursor.x;
    if (this.matched[index] === true || this.flipped.includes(index)) {
      return;
    }

    this.flipped.push(index);
    this.moves += 1;
    if (this.flipped.length < 2) {
      return;
    }

    const [first, second] = this.flipped;
    if (first === undefined || second === undefined) {
      return;
    }

    if (this.cards[first] === this.cards[second]) {
      this.matched[first] = true;
      this.matched[second] = true;
      this.flipped = [];
      this.currentScore += 100;
      if (this.matched.every(Boolean)) {
        this.currentScore += 400;
        this.currentStatus = "over";
      }
    } else {
      this.lockTimer = 45;
    }
  }
}
