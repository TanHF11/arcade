import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

type Direction = "up" | "down" | "left" | "right";

export type Game2048Status = "running" | "over";

export interface Game2048Snapshot {
  tick: number;
  status: Game2048Status;
  won: boolean;
  score: number;
  moves: number;
  grid: number[][];
}

const SIZE = 4;

/** 2048：同值合并、每次有效移动后生成新块；无空格且无相邻同值结束。 */
export class Game2048 {
  private rng: Rng;
  private currentTick = 0;
  private currentStatus: Game2048Status = "running";
  private currentScore = 0;
  private moves = 0;
  private axisLocked = false;
  private grid: number[][] = [];

  constructor(seed: number, initialGrid?: number[][]) {
    this.rng = createRng(seed);
    this.resetState(initialGrid);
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

    const direction = this.readDirection(frame);
    if (direction === null) {
      return;
    }
    if (!this.slide(direction)) {
      return;
    }

    this.moves += 1;
    this.spawnTile();
    if (!this.hasMoves()) {
      this.currentStatus = "over";
    }
  }

  snapshot(): Game2048Snapshot {
    return {
      tick: this.currentTick,
      status: this.currentStatus,
      won: this.grid.some((row) => row.some((value) => value >= 2048)),
      score: this.currentScore,
      moves: this.moves,
      grid: this.grid.map((row) => [...row]),
    };
  }

  private resetState(initialGrid?: number[][]): void {
    this.currentTick = 0;
    this.currentStatus = "running";
    this.currentScore = 0;
    this.moves = 0;
    this.axisLocked = false;

    if (initialGrid === undefined) {
      this.grid = Array.from({ length: SIZE }, () =>
        Array.from({ length: SIZE }, () => 0),
      );
      this.spawnTile();
      this.spawnTile();
    } else {
      this.grid = initialGrid.map((row) =>
        Array.from({ length: SIZE }, (_, index) => row[index] ?? 0),
      );
    }

    if (!this.hasMoves()) {
      this.currentStatus = "over";
    }
  }

  private readDirection(frame: ActionFrame): Direction | null {
    if (frame.justPressed.has("left")) {
      return "left";
    }
    if (frame.justPressed.has("right")) {
      return "right";
    }
    if (frame.justPressed.has("up")) {
      return "up";
    }
    if (frame.justPressed.has("down")) {
      return "down";
    }

    const magnitude = Math.hypot(frame.axis.x, frame.axis.y);
    if (magnitude < 0.35) {
      this.axisLocked = false;
      return null;
    }
    if (this.axisLocked) {
      return null;
    }
    this.axisLocked = true;

    if (Math.abs(frame.axis.x) >= Math.abs(frame.axis.y)) {
      return frame.axis.x > 0 ? "right" : "left";
    }
    return frame.axis.y > 0 ? "down" : "up";
  }

  private slide(direction: Direction): boolean {
    const before = this.grid.map((row) => [...row]);

    for (let line = 0; line < SIZE; line += 1) {
      const coordinates: Array<{ x: number; y: number }> = [];
      for (let index = 0; index < SIZE; index += 1) {
        coordinates.push(this.coordinate(direction, line, index));
      }

      const values = coordinates
        .map(({ x, y }) => this.at(x, y))
        .filter((value) => value > 0);

      const merged: number[] = [];
      for (let index = 0; index < values.length; index += 1) {
        const value = values[index] ?? 0;
        if (index + 1 < values.length && values[index + 1] === value) {
          const combined = value * 2;
          merged.push(combined);
          this.currentScore += combined;
          index += 1;
        } else {
          merged.push(value);
        }
      }

      while (merged.length < SIZE) {
        merged.push(0);
      }

      coordinates.forEach(({ x, y }, index) => {
        this.set(x, y, merged[index] ?? 0);
      });
    }

    return this.grid.some((row, y) =>
      row.some((value, x) => value !== (before[y]?.[x] ?? 0)),
    );
  }

  private coordinate(
    direction: Direction,
    line: number,
    index: number,
  ): { x: number; y: number } {
    switch (direction) {
      case "left":
        return { x: index, y: line };
      case "right":
        return { x: SIZE - 1 - index, y: line };
      case "up":
        return { x: line, y: index };
      case "down":
        return { x: line, y: SIZE - 1 - index };
    }
  }

  private spawnTile(): void {
    const empty: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        if (this.at(x, y) === 0) {
          empty.push({ x, y });
        }
      }
    }
    if (empty.length === 0) {
      return;
    }

    const spot = empty[this.rng.int(0, empty.length - 1)];
    if (spot !== undefined) {
      this.set(spot.x, spot.y, this.rng.next() < 0.9 ? 2 : 4);
    }
  }

  private hasMoves(): boolean {
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        const value = this.at(x, y);
        if (value === 0) {
          return true;
        }
        if (x + 1 < SIZE && this.at(x + 1, y) === value) {
          return true;
        }
        if (y + 1 < SIZE && this.at(x, y + 1) === value) {
          return true;
        }
      }
    }
    return false;
  }

  private at(x: number, y: number): number {
    return this.grid[y]?.[x] ?? 0;
  }

  private set(x: number, y: number, value: number): void {
    const row = this.grid[y];
    if (row !== undefined) {
      row[x] = value;
    }
  }
}
