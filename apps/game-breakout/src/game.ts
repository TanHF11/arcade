import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Brick extends Rect {
  alive: boolean;
  row: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export type BreakoutStatus = "running" | "over" | "won";

export interface BreakoutSnapshot {
  tick: number;
  status: BreakoutStatus;
  score: number;
  lives: number;
  paddle: Rect;
  ball: Ball;
  bricks: Brick[];
  width: number;
  height: number;
}

export interface BreakoutOptions {
  seed: number;
}

const WIDTH = 960;
const HEIGHT = 540;
const PADDLE_W = 120;
const PADDLE_H = 14;
const PADDLE_SPEED = 8;
const BALL_R = 8;
const BALL_SPEED = 6.2;
const BRICK_COLS = 10;
const BRICK_ROWS = 5;
const BRICK_W = 80;
const BRICK_H = 20;
const BRICK_GAP = 8;
const BRICK_TOP = 72;
const BRICK_LEFT =
  (WIDTH - (BRICK_COLS * BRICK_W + (BRICK_COLS - 1) * BRICK_GAP)) / 2;
const MAX_BOUNCE = Math.PI / 3;
const START_LIVES = 3;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** 确定性打砖块：左右移动挡板，击碎全部砖块获胜，掉球 3 次结束。 */
export class BreakoutGame {
  readonly width = WIDTH;
  readonly height = HEIGHT;

  private rng: Rng;
  private currentTick = 0;
  private currentStatus: BreakoutStatus = "running";
  private currentScore = 0;
  private currentLives = START_LIVES;
  private paddle: Rect;
  private ball: Ball;
  private bricks: Brick[] = [];

  constructor(options: BreakoutOptions) {
    this.rng = createRng(options.seed);
    this.paddle = { x: WIDTH / 2 - PADDLE_W / 2, y: HEIGHT - 40, w: PADDLE_W, h: PADDLE_H };
    this.ball = { x: WIDTH / 2, y: 0, vx: 0, vy: 0, r: BALL_R };
    this.reset(options.seed);
  }

  get isOver(): boolean {
    return this.currentStatus !== "running";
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
    this.currentStatus = "running";
    this.currentScore = 0;
    this.currentLives = START_LIVES;
    this.paddle = { x: WIDTH / 2 - PADDLE_W / 2, y: HEIGHT - 40, w: PADDLE_W, h: PADDLE_H };
    this.bricks = [];

    for (let row = 0; row < BRICK_ROWS; row += 1) {
      for (let col = 0; col < BRICK_COLS; col += 1) {
        this.bricks.push({
          x: BRICK_LEFT + col * (BRICK_W + BRICK_GAP),
          y: BRICK_TOP + row * (BRICK_H + BRICK_GAP),
          w: BRICK_W,
          h: BRICK_H,
          alive: true,
          row,
        });
      }
    }

    this.serve();
  }

  step(frame: ActionFrame): void {
    if (this.currentStatus !== "running") {
      return;
    }

    this.currentTick += 1;
    this.movePaddle(frame);
    this.moveBall();
  }

  snapshot(): BreakoutSnapshot {
    return {
      tick: this.currentTick,
      status: this.currentStatus,
      score: this.currentScore,
      lives: this.currentLives,
      paddle: { ...this.paddle },
      ball: { ...this.ball },
      bricks: this.bricks.map((brick) => ({ ...brick })),
      width: this.width,
      height: this.height,
    };
  }

  private serve(): void {
    this.ball = {
      x: this.paddle.x + this.paddle.w / 2,
      y: this.paddle.y - BALL_R - 2,
      vx: this.rng.range(-2, 2),
      vy: -BALL_SPEED,
      r: BALL_R,
    };
  }

  private movePaddle(frame: ActionFrame): void {
    let dx = 0;
    if (frame.held.has("left")) {
      dx -= 1;
    }
    if (frame.held.has("right")) {
      dx += 1;
    }
    if (dx === 0 && frame.axis.x !== 0) {
      dx = frame.axis.x;
    }

    this.paddle.x = clamp(
      this.paddle.x + dx * PADDLE_SPEED,
      0,
      this.width - this.paddle.w,
    );
  }

  private moveBall(): void {
    const ball = this.ball;
    ball.x += ball.vx;
    ball.y += ball.vy;

    if (ball.x - ball.r < 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x + ball.r > this.width) {
      ball.x = this.width - ball.r;
      ball.vx = -Math.abs(ball.vx);
    }

    if (ball.y - ball.r < 0) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy);
    }

    if (
      ball.vy > 0 &&
      ball.y + ball.r >= this.paddle.y &&
      ball.y - ball.r <= this.paddle.y + this.paddle.h &&
      ball.x >= this.paddle.x - ball.r &&
      ball.x <= this.paddle.x + this.paddle.w + ball.r
    ) {
      ball.y = this.paddle.y - ball.r;
      const relative =
        (ball.x - (this.paddle.x + this.paddle.w / 2)) / (this.paddle.w / 2);
      const angle = clamp(relative, -1, 1) * MAX_BOUNCE;
      ball.vx = Math.sin(angle) * BALL_SPEED;
      ball.vy = -Math.cos(angle) * BALL_SPEED;
    }

    for (const brick of this.bricks) {
      if (!brick.alive) {
        continue;
      }
      if (
        ball.x + ball.r > brick.x &&
        ball.x - ball.r < brick.x + brick.w &&
        ball.y + ball.r > brick.y &&
        ball.y - ball.r < brick.y + brick.h
      ) {
        brick.alive = false;
        this.currentScore += 50;
        ball.vy = ball.y < brick.y + brick.h / 2 ? -Math.abs(ball.vy) : Math.abs(ball.vy);
        break;
      }
    }

    if (this.bricks.every((brick) => !brick.alive)) {
      this.currentStatus = "won";
      return;
    }

    if (ball.y - ball.r > this.height) {
      this.currentLives -= 1;
      if (this.currentLives <= 0) {
        this.currentStatus = "over";
      } else {
        this.serve();
      }
    }
  }
}
