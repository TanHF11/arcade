import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export interface PaddleRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export type PaddleStatus = "running" | "over" | "won";

export interface PaddleSnapshot {
  tick: number;
  status: PaddleStatus;
  score: number;
  player: PaddleRect;
  ai: PaddleRect;
  ball: BallState;
  playerPoints: number;
  aiPoints: number;
  width: number;
  height: number;
}

export interface PaddleGameOptions {
  seed: number;
  width?: number;
  height?: number;
}

const PLAYER_X = 48;
const AI_MARGIN = 48;
const PADDLE_W = 16;
const PADDLE_H = 96;
const BALL_R = 9;
const BALL_SPEED = 7.4;
const PLAYER_SPEED = 7;
const AI_SPEED = 5.8;
const WIN_POINTS = 5;
const MAX_BOUNCE = Math.PI / 3;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * 确定性 1v1 乒乓：玩家在左、AI 在右，先到 5 分结束。
 * 只依赖固定步长、种子和输入，可用于挑战与回放。
 */
export class PaddleGame {
  readonly width: number;
  readonly height: number;

  private rng: Rng;
  private currentTick = 0;
  private currentStatus: PaddleStatus = "running";
  private currentScore = 0;
  private playerPoints = 0;
  private aiPoints = 0;
  private player: PaddleRect;
  private ai: PaddleRect;
  private ball: BallState;

  constructor(options: PaddleGameOptions) {
    this.width = options.width ?? 960;
    this.height = options.height ?? 540;
    this.rng = createRng(options.seed);
    this.player = {
      x: PLAYER_X,
      y: this.height / 2 - PADDLE_H / 2,
      w: PADDLE_W,
      h: PADDLE_H,
    };
    this.ai = {
      x: this.width - AI_MARGIN - PADDLE_W,
      y: this.height / 2 - PADDLE_H / 2,
      w: PADDLE_W,
      h: PADDLE_H,
    };
    this.ball = { x: this.width / 2, y: this.height / 2, vx: -BALL_SPEED, vy: 0, r: BALL_R };
    this.serve(-1);
  }

  get tick(): number {
    return this.currentTick;
  }

  get score(): number {
    return this.currentScore;
  }

  get status(): PaddleStatus {
    return this.currentStatus;
  }

  get isOver(): boolean {
    return this.currentStatus !== "running";
  }

  reset(seed: number): void {
    this.rng = createRng(seed);
    this.currentTick = 0;
    this.currentStatus = "running";
    this.currentScore = 0;
    this.playerPoints = 0;
    this.aiPoints = 0;
    this.player = {
      x: PLAYER_X,
      y: this.height / 2 - PADDLE_H / 2,
      w: PADDLE_W,
      h: PADDLE_H,
    };
    this.ai = {
      x: this.width - AI_MARGIN - PADDLE_W,
      y: this.height / 2 - PADDLE_H / 2,
      w: PADDLE_W,
      h: PADDLE_H,
    };
    this.serve(-1);
  }

  step(frame: ActionFrame): void {
    if (this.currentStatus !== "running") {
      return;
    }

    this.currentTick += 1;
    this.movePlayer(frame);
    this.moveAi();
    this.moveBall();
  }

  snapshot(): PaddleSnapshot {
    return {
      tick: this.currentTick,
      status: this.currentStatus,
      score: this.currentScore,
      player: { ...this.player },
      ai: { ...this.ai },
      ball: { ...this.ball },
      playerPoints: this.playerPoints,
      aiPoints: this.aiPoints,
      width: this.width,
      height: this.height,
    };
  }

  private serve(direction: 1 | -1): void {
    const angle = this.rng.range(-0.55, 0.55);
    this.ball = {
      x: this.width / 2,
      y: this.height / 2,
      vx: Math.cos(angle) * BALL_SPEED * direction,
      vy: Math.sin(angle) * BALL_SPEED,
      r: BALL_R,
    };
  }

  private movePlayer(frame: ActionFrame): void {
    let dy = 0;
    if (frame.held.has("up")) {
      dy -= 1;
    }
    if (frame.held.has("down")) {
      dy += 1;
    }
    if (dy === 0 && frame.axis.y !== 0) {
      dy = frame.axis.y;
    }

    this.player.y = clamp(
      this.player.y + dy * PLAYER_SPEED,
      0,
      this.height - this.player.h,
    );
  }

  private moveAi(): void {
    const target = this.ball.y - this.ai.h / 2;
    const diff = target - this.ai.y;
    this.ai.y = clamp(
      this.ai.y + clamp(diff, -AI_SPEED, AI_SPEED),
      0,
      this.height - this.ai.h,
    );
  }

  private moveBall(): void {
    const ball = this.ball;
    ball.x += ball.vx;
    ball.y += ball.vy;

    if (ball.y - ball.r < 0) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy);
    } else if (ball.y + ball.r > this.height) {
      ball.y = this.height - ball.r;
      ball.vy = -Math.abs(ball.vy);
    }

    if (ball.vx < 0 && this.hitsPaddle(ball, this.player)) {
      ball.x = this.player.x + this.player.w + ball.r;
      this.bounce(ball, this.player, 1);
      this.currentScore += 1;
    } else if (ball.vx > 0 && this.hitsPaddle(ball, this.ai)) {
      ball.x = this.ai.x - ball.r;
      this.bounce(ball, this.ai, -1);
      this.currentScore += 1;
    }

    if (ball.x + ball.r < 0) {
      this.aiPoints += 1;
      if (this.aiPoints >= WIN_POINTS) {
        this.currentStatus = "over";
      } else {
        this.serve(-1);
      }
    } else if (ball.x - ball.r > this.width) {
      this.playerPoints += 1;
      this.currentScore += 100;
      if (this.playerPoints >= WIN_POINTS) {
        this.currentStatus = "won";
      } else {
        this.serve(1);
      }
    }
  }

  private hitsPaddle(ball: BallState, paddle: PaddleRect): boolean {
    return (
      ball.x + ball.r >= paddle.x &&
      ball.x - ball.r <= paddle.x + paddle.w &&
      ball.y + ball.r >= paddle.y &&
      ball.y - ball.r <= paddle.y + paddle.h
    );
  }

  private bounce(ball: BallState, paddle: PaddleRect, direction: 1 | -1): void {
    const relative = (ball.y - (paddle.y + paddle.h / 2)) / (paddle.h / 2);
    const angle = clamp(relative, -1, 1) * MAX_BOUNCE;
    ball.vx = Math.cos(angle) * BALL_SPEED * direction;
    ball.vy = Math.sin(angle) * BALL_SPEED;
  }
}
