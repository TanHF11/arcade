import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export interface Cell {
  x: number;
  y: number;
}

type Direction = Cell;

export type SnakeStatus = "running" | "over";

export interface SnakeSnapshot {
  tick: number;
  status: SnakeStatus;
  score: number;
  snake: Cell[];
  food: Cell;
  cols: number;
  rows: number;
  cell: number;
  width: number;
  height: number;
  foodEaten: number;
}

const RIGHT: Direction = { x: 1, y: 0 };
const LEFT: Direction = { x: -1, y: 0 };
const UP: Direction = { x: 0, y: -1 };
const DOWN: Direction = { x: 0, y: 1 };

/**
 * 网格贪吃蛇：吃到食物变长加分，撞墙或撞到自己结束。
 * 移动节奏由固定 tick 决定，种子只影响食物位置。
 */
export class SnakeGame {
  readonly cols = 32;
  readonly rows = 18;
  readonly cell = 30;
  readonly width = this.cols * this.cell;
  readonly height = this.rows * this.cell;

  private rng: Rng;
  private currentTick = 0;
  private currentStatus: SnakeStatus = "running";
  private currentScore = 0;
  private foodEaten = 0;
  private snake: Cell[] = [];
  private direction: Direction = RIGHT;
  private pending: Direction = RIGHT;
  private food: Cell = { x: 0, y: 0 };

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
    this.readDirection(frame);

    const interval = Math.max(4, 8 - Math.floor(this.foodEaten / 2));
    if (this.currentTick % interval !== 0) {
      return;
    }

    this.advance();
  }

  snapshot(): SnakeSnapshot {
    return {
      tick: this.currentTick,
      status: this.currentStatus,
      score: this.currentScore,
      snake: this.snake.map((cell) => ({ ...cell })),
      food: { ...this.food },
      cols: this.cols,
      rows: this.rows,
      cell: this.cell,
      width: this.width,
      height: this.height,
      foodEaten: this.foodEaten,
    };
  }

  private resetState(): void {
    this.currentTick = 0;
    this.currentStatus = "running";
    this.currentScore = 0;
    this.foodEaten = 0;

    const cx = Math.floor(this.cols / 2);
    const cy = Math.floor(this.rows / 2);
    this.snake = [
      { x: cx, y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy },
    ];
    this.direction = RIGHT;
    this.pending = RIGHT;
    this.food = { x: cx + 2, y: cy };
  }

  private readDirection(frame: ActionFrame): void {
    if (frame.axis.x !== 0 || frame.axis.y !== 0) {
      if (Math.abs(frame.axis.x) >= Math.abs(frame.axis.y)) {
        this.setDirection(frame.axis.x > 0 ? RIGHT : LEFT);
      } else {
        this.setDirection(frame.axis.y > 0 ? DOWN : UP);
      }
    }

    if (frame.justPressed.has("up")) {
      this.setDirection(UP);
    }
    if (frame.justPressed.has("down")) {
      this.setDirection(DOWN);
    }
    if (frame.justPressed.has("left")) {
      this.setDirection(LEFT);
    }
    if (frame.justPressed.has("right")) {
      this.setDirection(RIGHT);
    }
  }

  private setDirection(next: Direction): void {
    if (this.direction.x + next.x === 0 && this.direction.y + next.y === 0) {
      return;
    }
    this.pending = next;
  }

  private advance(): void {
    this.direction = this.pending;

    const head = this.snake[0];
    if (head === undefined) {
      return;
    }

    const next = {
      x: head.x + this.direction.x,
      y: head.y + this.direction.y,
    };

    if (next.x < 0 || next.x >= this.cols || next.y < 0 || next.y >= this.rows) {
      this.currentStatus = "over";
      return;
    }

    const eating = next.x === this.food.x && next.y === this.food.y;
    const body = eating ? this.snake : this.snake.slice(0, -1);
    if (body.some((segment) => segment.x === next.x && segment.y === next.y)) {
      this.currentStatus = "over";
      return;
    }

    if (!eating) {
      this.snake.pop();
    }
    this.snake.unshift(next);

    if (eating) {
      this.currentScore += 10;
      this.foodEaten += 1;
      this.placeFood();
    }
  }

  private placeFood(): void {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const candidate = {
        x: this.rng.int(0, this.cols - 1),
        y: this.rng.int(0, this.rows - 1),
      };
      if (
        !this.snake.some(
          (segment) => segment.x === candidate.x && segment.y === candidate.y,
        )
      ) {
        this.food = candidate;
        return;
      }
    }
  }
}
