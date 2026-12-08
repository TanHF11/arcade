import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export interface MinesweeperSnapshot {
  tick: number;
  status: "running" | "over";
  won: boolean;
  score: number;
  moves: number;
  flags: number;
  mines: number;
  size: number;
  values: number[];
  revealed: boolean[];
  flagged: boolean[];
  cursor: number;
}

const SIZE = 9;
const MINES = 10;

export class MinesweeperGame {
  private rng: Rng;
  private currentTick = 0;
  private status: "running" | "over" = "running";
  private currentScore = 0;
  private moves = 0;
  private cursor = Math.floor(SIZE * SIZE / 2);
  private values: number[] = [];
  private revealed: boolean[] = [];
  private flagged: boolean[] = [];
  private minesPlaced = false;
  private axisLocked = false;
  private won = false;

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
    return this.status === "over";
  }

  reset(seed: number): void {
    this.rng = createRng(seed);
    this.resetState();
  }

  step(frame: ActionFrame): void {
    if (this.status === "over") {
      return;
    }
    this.currentTick += 1;
    this.moveCursor(frame);

    if (frame.justPressed.has("attack")) {
      this.reveal(this.cursor);
    } else if (frame.justPressed.has("jump")) {
      this.toggleFlag(this.cursor);
    }
  }

  snapshot(): MinesweeperSnapshot {
    return {
      tick: this.currentTick,
      status: this.status,
      won: this.won,
      score: this.currentScore,
      moves: this.moves,
      flags: this.flagged.filter(Boolean).length,
      mines: MINES,
      size: SIZE,
      values: [...this.values],
      revealed: [...this.revealed],
      flagged: [...this.flagged],
      cursor: this.cursor,
    };
  }

  private resetState(): void {
    this.currentTick = 0;
    this.status = "running";
    this.currentScore = 0;
    this.moves = 0;
    this.cursor = Math.floor(SIZE * SIZE / 2);
    this.values = Array.from({ length: SIZE * SIZE }, () => 0);
    this.revealed = Array.from({ length: SIZE * SIZE }, () => false);
    this.flagged = Array.from({ length: SIZE * SIZE }, () => false);
    this.minesPlaced = false;
    this.axisLocked = false;
    this.won = false;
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
    const y = Math.max(
      0,
      Math.min(SIZE - 1, Math.floor(this.cursor / SIZE) + dy),
    );
    this.cursor = y * SIZE + x;
  }

  private placeMines(safe: number): void {
    const forbidden = new Set<number>([safe, ...this.neighbors(safe)]);
    let placed = 0;
    let guard = 0;
    while (placed < MINES && guard < 1000) {
      guard += 1;
      const index = this.rng.int(0, SIZE * SIZE - 1);
      if (forbidden.has(index) || this.values[index] === -1) {
        continue;
      }
      this.values[index] = -1;
      placed += 1;
    }

    for (let index = 0; index < this.values.length; index += 1) {
      if (this.values[index] === -1) {
        continue;
      }
      this.values[index] = this.neighbors(index).filter(
        (neighbor) => this.values[neighbor] === -1,
      ).length;
    }
    this.minesPlaced = true;
  }

  private reveal(start: number): void {
    if (this.revealed[start] === true || this.flagged[start] === true) {
      return;
    }
    if (!this.minesPlaced) {
      this.placeMines(start);
    }
    this.moves += 1;

    if (this.values[start] === -1) {
      this.revealed = this.revealed.map(
        (flag, index) => flag || this.values[index] === -1,
      );
      this.status = "over";
      return;
    }

    const stack = [start];
    while (stack.length > 0) {
      const index = stack.pop();
      if (
        index === undefined ||
        this.revealed[index] === true ||
        this.flagged[index] === true
      ) {
        continue;
      }
      const value = this.values[index];
      if (value === undefined || value === -1) {
        continue;
      }
      this.revealed[index] = true;
      this.currentScore += 10;
      if (value === 0) {
        for (const neighbor of this.neighbors(index)) {
          if (!this.revealed[neighbor]) {
            stack.push(neighbor);
          }
        }
      }
    }

    this.checkWin();
  }

  private toggleFlag(index: number): void {
    if (this.revealed[index] === true) {
      return;
    }
    this.flagged[index] = !this.flagged[index];
    this.moves += 1;
  }

  private checkWin(): void {
    const allSafeRevealed = this.revealed.every(
      (flag, index) => this.values[index] === -1 || flag,
    );
    if (!allSafeRevealed) {
      return;
    }
    this.status = "over";
    this.won = true;
    this.currentScore += 500 + Math.max(0, 300 - Math.floor(this.currentTick / 10));
  }

  private neighbors(index: number): number[] {
    const x = index % SIZE;
    const y = Math.floor(index / SIZE);
    const result: number[] = [];
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) {
          continue;
        }
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE) {
          result.push(ny * SIZE + nx);
        }
      }
    }
    return result;
  }
}
