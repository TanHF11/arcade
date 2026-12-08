import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export interface Cell {
  x: number;
  y: number;
}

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
  moveTicks: number;
}

export interface SnakeGameOptions {
  seed: number;
  cols?: number;
  rows?: number;
  cell?: number;
  moveTicks?: number;
}

const DEFAULT_COLS = 32;
const DEFAULT_ROWS = 18;
const DEFAULT_CELL = 30;
const DEFAULT_MOVE_TICKS = 6;

function isOpposite(a: Cell, b: Cell): boolean {
  return a.x === -b.x && a.y === -b.y;
}

function same(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

/** 确定性贪吃蛇：每 6 个逻辑帧移动一格，撞墙/撞自己结束。 */
export class SnakeGame {
  readonly cols: number;
  readonly rows: number;
  readonly cell: number;
  readonly moveTicks: number;

  private rng: Rng;
  private currentTick = 0;
  private currentScore = 0;
  private currentStatus: SnakeStatus = "running";
  private snake: Cell[] = [];
  private direction: Cell = { x: 1, y: 0 };
  private queue: Cell[] = [];
  private food: Cell = { x: 0, y: 0 };
  private moveCounter = 0;

  constructor(options: SnakeGameOptions) {
    this.cols = options.cols ?? DEFAULT_COLS;
    this.rows = options.rows ?? DEFAULT_ROWS;
    this.cell = options.cell ?? DEFAULT_CELL;
    this.moveTicks = options.moveTicks ?? DEFAULT_MOVE_TICKS;
    this.rng = createRng(options.seed);
    this.reset(options.seed);
  }

  get isOver(): boolean {
    return this.currentStatus === "over";
  }

  get tick(): number {
    return this.currentTick;
  }

  get score(): number {
    return this.currentScore;
  }

  reset(seed: number): void {
    this.rng = createRng(seed);
    this.currentTick = 0;
    this.currentScore = 0;
    this.currentStatus = "running";
    this.moveCounter = 0;
    this.direction = { x: 1, y: 0 };
    this.queue = [];

    const midY = Math.floor(this.rows / 2);
    this.snake = [
      { x: 5, y: midY },
      { x: 4, y: midY },
      { x: 3, y: midY },
    ];
    this.food = this.spawnFood();
  }

  step(frame: ActionFrame): void {
    if (this.currentStatus === "over") {
      return;
    }

    this.currentTick += 1;
    this.queueDirection(frame);

    this.moveCounter += 1;
    if (this.moveCounter < this.moveTicks) {
      return;
    }
    this.moveCounter = 0;
    this.advance();
  }

  snapshot(): SnakeSnapshot {
    return {
      tick: this.currentTick,
      status: this.currentStatus,
      score: this.currentScore,
      snake: this.snake.map((segment) => ({ ...segment })),
      food: { ...this.food },
      cols: this.cols,
      rows: this.rows,
      cell: this.cell,
      moveTicks: this.moveTicks,
    };
  }

  private queueDirection(frame: ActionFrame): void {
    let next: Cell | null = null;
    if (frame.justPressed.has("up")) {
      next = { x: 0, y: -1 };
    } else if (frame.justPressed.has("down")) {
      next = { x: 0, y: 1 };
    } else if (frame.justPressed.has("left")) {
      next = { x: -1, y: 0 };
    } else if (frame.justPressed.has("right")) {
      next = { x: 1, y: 0 };
    }

    if (next === null) {
      return;
    }

    const last = this.queue.length > 0 ? this.queue[this.queue.length - 1] : this.direction;
    if (last === undefined || isOpposite(next, last) || same(next, last)) {
      return;
    }

    if (this.queue.length < 2) {
      this.queue.push(next);
    }
  }

  private advance(): void {
    const nextDirection = this.queue.shift();
    if (nextDirection !== undefined) {
      this.direction = nextDirection;
    }

    const head = this.snake[0];
    if (head === undefined) {
      return;
    }

    const next = { x: head.x + this.direction.x, y: head.y + this.direction.y };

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

    this.snake.unshift(next);
    if (eating) {
      this.currentScore += 10;
      this.food = this.spawnFood();
    } else {
      this.snake.pop();
    }
  }

  private spawnFood(): Cell {
    const occupied = new Set(
      this.snake.map((segment) => `${segment.x},${segment.y}`),
    );
    const free: Cell[] = [];

    for (let y = 0; y < this.rows; y += 1) {
      for (let x = 0; x < this.cols; x += 1) {
        if (!occupied.has(`${x},${y}`)) {
          free.push({ x, y });
        }
      }
    }

    if (free.length === 0) {
      return { x: -1, y: -1 };
    }

    return free[this.rng.int(0, free.length - 1)] ?? { x: -1, y: -1 };
  }
}
