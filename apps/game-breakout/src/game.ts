import type { ActionFrame } from "@arcade/input";

export interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  alive: boolean;
  hue: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface Paddle {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type BreakoutStatus = "running" | "over";

export interface BreakoutSnapshot {
  tick: number;
  status: BreakoutStatus;
  won: boolean;
  score: number;
  lives: number;
  paddle: Paddle;
  ball: Ball;
  bricks: Brick[];
  bricksLeft: number;
  width: number;
  height: number;
}

const WIDTH = 960;
const HEIGHT = 540;
const COLS = 10;
const ROWS = 5;
const BRICK_W = 76;
const BRICK_H = 22;
const GAP = 8;
const LEFT = (WIDTH - (COLS * BRICK_W + (COLS - 1) * GAP)) / 2;
const TOP = 72;
const PADDLE_Y = HEIGHT - 46;
const PADDLE_W = 120;
const PADDLE_H = 14;

/** 打砖块：挡板反弹角度由落点决定，砖块清空或掉光生命结束。 */
export class BreakoutGame {
  readonly width = WIDTH;
  readonly height = HEIGHT;

  private currentTick = 0;
  private currentStatus: BreakoutStatus = "running";
  private currentScore = 0;
  private currentLives = 3;
  private paddle: Paddle = { x: 0, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H };
  private ball: Ball = { x: 0, y: 0, vx: 0, vy: 0, r: 8 };
  private bricks: Brick[] = [];
  private bricksLeft = 0;

  constructor(_seed: number) {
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

  reset(_seed: number): void {
    this.resetState();
  }

  step(frame: ActionFrame): void {
    if (this.currentStatus === "over") {
      return;
    }

    this.currentTick += 1;
    this.movePaddle(frame);
    this.moveBall();

    if (this.currentStatus === "running" && this.bricksLeft === 0) {
      this.currentStatus = "over";
      this.currentScore += 200;
    }
  }

  snapshot(): BreakoutSnapshot {
    return {
      tick: this.currentTick,
      status: this.currentStatus,
      won: this.currentStatus === "over" && this.bricksLeft === 0,
      score: this.currentScore,
      lives: this.currentLives,
      paddle: { ...this.paddle },
      ball: { ...this.ball },
      bricks: this.bricks.map((brick) => ({ ...brick })),
      bricksLeft: this.bricksLeft,
      width: this.width,
      height: this.height,
    };
  }

  private resetState(): void {
    this.currentTick = 0;
    this.currentStatus = "running";
    this.currentScore = 0;
    this.currentLives = 3;
    this.paddle = { x: (WIDTH - PADDLE_W) / 2, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H };
    this.bricks = [];
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        this.bricks.push({
          x: LEFT + col * (BRICK_W + GAP),
          y: TOP + row * (BRICK_H + GAP),
          w: BRICK_W,
          h: BRICK_H,
          alive: true,
          hue: 165 + row * 34,
        });
      }
    }
    this.bricksLeft = this.bricks.length;
    this.resetBall(3.4);
  }

  private resetBall(vx: number): void {
    this.ball = {
      x: this.paddle.x + this.paddle.w / 2,
      y: this.paddle.y - 10,
      vx,
      vy: -5.4,
      r: 8,
    };
  }

  private movePaddle(frame: ActionFrame): void {
    let direction = frame.axis.x;
    if (frame.held.has("left")) {
      direction -= 1;
    }
    if (frame.held.has("right")) {
      direction += 1;
    }
    direction = Math.max(-1, Math.min(1, direction));
    this.paddle.x += direction * 9;
    this.paddle.x = Math.max(12, Math.min(WIDTH - this.paddle.w - 12, this.paddle.x));
  }

  private moveBall(): void {
    const ball = this.ball;
    ball.x += ball.vx;
    ball.y += ball.vy;

    if (ball.x - ball.r < 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x + ball.r > WIDTH) {
      ball.x = WIDTH - ball.r;
      ball.vx = -Math.abs(ball.vx);
    }

    if (ball.y - ball.r < 0) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy);
    }

    this.hitPaddle();
    this.hitBricks();

    if (ball.y - ball.r > HEIGHT) {
      this.currentLives -= 1;
      if (this.currentLives <= 0) {
        this.currentStatus = "over";
      } else {
        this.resetBall(this.currentLives % 2 === 0 ? 3.4 : -3.4);
      }
    }
  }

  private hitPaddle(): void {
    const ball = this.ball;
    const paddle = this.paddle;
    if (ball.vy <= 0) {
      return;
    }
    if (
      ball.y + ball.r < paddle.y ||
      ball.y - ball.r > paddle.y + paddle.h ||
      ball.x < paddle.x - ball.r ||
      ball.x > paddle.x + paddle.w + ball.r
    ) {
      return;
    }

    ball.y = paddle.y - ball.r;
    const relative = Math.max(
      -1,
      Math.min(1, (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2)),
    );
    const speed = Math.min(11, Math.hypot(ball.vx, ball.vy) * 1.015);
    const angle = relative * 1.05;
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.abs(Math.cos(angle) * speed);
  }

  private hitBricks(): void {
    const ball = this.ball;
    for (const brick of this.bricks) {
      if (!brick.alive) {
        continue;
      }
      if (
        ball.x + ball.r < brick.x ||
        ball.x - ball.r > brick.x + brick.w ||
        ball.y + ball.r < brick.y ||
        ball.y - ball.r > brick.y + brick.h
      ) {
        continue;
      }

      brick.alive = false;
      this.bricksLeft -= 1;
      this.currentScore += 10;

      const previousY = ball.y - ball.vy;
      const hitVertically =
        previousY + ball.r <= brick.y || previousY - ball.r >= brick.y + brick.h;
      if (hitVertically) {
        ball.vy = -ball.vy;
      } else {
        ball.vx = -ball.vx;
      }
      return;
    }
  }
}
