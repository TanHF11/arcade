import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export type WhackStatus = "running" | "over";

export interface Mole {
  cell: number;
  ttl: number;
}

export interface WhackSnapshot {
  tick: number;
  durationTicks: number;
  status: WhackStatus;
  won: boolean;
  score: number;
  hits: number;
  misses: number;
  combo: number;
  cursor: number;
  moles: Mole[];
}

const SIZE = 3;
const MAX_MOLES = 3;

/** 打地鼠：限时 60 秒，移动光标敲击冒头的地鼠，连击有额外分。 */
export class WhackGame {
  private rng: Rng;
  private currentTick = 0;
  private currentScore = 0;
  private hits = 0;
  private misses = 0;
  private combo = 0;
  private status: WhackStatus = "running";
  private cursor = 4;
  private moles: Mole[] = [];
  private spawnTimer = 30;
  private axisLocked = false;
  private readonly duration: number;

  constructor(seed: number, durationTicks = 3600) {
    this.rng = createRng(seed);
    this.duration = Math.max(1, Math.floor(durationTicks));
    this.resetState();
  }

  get tick(): number {
    return this.currentTick;
  }

  get score(): number {
    return this.currentScore;
  }

  get isOver(): boolean {
    return this.status === "over";
  }

  reset(_seed: number): void {
    this.rng = createRng(_seed);
    this.resetState();
  }

  step(frame: ActionFrame): void {
    if (this.status === "over") {
      return;
    }

    this.currentTick += 1;
    if (this.currentTick >= this.duration) {
      this.status = "over";
      return;
    }

    this.moveCursor(frame);
    if (frame.justPressed.has("attack") || frame.justPressed.has("jump")) {
      this.whack();
    }

    this.moles = this.moles
      .map((mole) => ({ ...mole, ttl: mole.ttl - 1 }))
      .filter((mole) => mole.ttl > 0);

    this.spawnTimer -= 1;
    if (this.spawnTimer <= 0) {
      this.spawnMole();
      this.spawnTimer = Math.max(22, 48 - this.hits * 2);
    }
  }

  snapshot(): WhackSnapshot {
    return {
      tick: this.currentTick,
      durationTicks: this.duration,
      status: this.status,
      won: false,
      score: this.currentScore,
      hits: this.hits,
      misses: this.misses,
      combo: this.combo,
      cursor: this.cursor,
      moles: this.moles.map((mole) => ({ ...mole })),
    };
  }

  private resetState(): void {
    this.currentTick = 0;
    this.currentScore = 0;
    this.hits = 0;
    this.misses = 0;
    this.combo = 0;
    this.status = "running";
    this.cursor = 4;
    this.moles = [];
    this.spawnTimer = 30;
    this.axisLocked = false;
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

    const x = Math.max(0, Math.min(SIZE - 1, (this.cursor % SIZE) + dx));
    const y = Math.max(0, Math.min(SIZE - 1, Math.floor(this.cursor / SIZE) + dy));
    this.cursor = y * SIZE + x;
  }

  private whack(): void {
    const index = this.moles.findIndex((mole) => mole.cell === this.cursor);
    if (index < 0) {
      this.misses += 1;
      this.combo = 0;
      return;
    }

    this.moles.splice(index, 1);
    this.hits += 1;
    this.combo += 1;
    this.currentScore += 10 + Math.min(5, this.combo) * 2;
  }

  private spawnMole(): void {
    if (this.moles.length >= MAX_MOLES) {
      return;
    }

    const occupied = new Set(this.moles.map((mole) => mole.cell));
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const cell = this.rng.int(0, SIZE * SIZE - 1);
      if (!occupied.has(cell)) {
        this.moles.push({ cell, ttl: 72 });
        return;
      }
    }
  }
}
