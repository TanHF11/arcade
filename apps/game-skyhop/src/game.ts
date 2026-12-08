import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export type SkyStatus = "running" | "over";

export interface Pipe {
  x: number;
  gapY: number;
  gapHeight: number;
  passed: boolean;
}

export interface SkySnapshot {
  tick: number;
  status: SkyStatus;
  score: number;
  birdX: number;
  birdY: number;
  birdR: number;
  pipes: Pipe[];
  pipeWidth: number;
  groundY: number;
  width: number;
  height: number;
}

const GRAVITY = 0.62;
const JUMP = -9;
const PIPE_W = 76;
const GAP_H = 150;
const PIPE_SPEED = 3.4;
const SPAWN_INTERVAL = 92;
const MARGIN = 80;
const BIRD_X = 200;
const BIRD_R = 14;

/**
 * 单键飞行：按跳跃躲避管道，穿过一根 +10 分。
 * 种子决定管道缺口位置，固定步长保证可回放。
 */
export class SkyHopGame {
  readonly width = 960;
  readonly height = 540;
  readonly groundY = 500;

  private rng: Rng;
  private currentTick = 0;
  private currentStatus: SkyStatus = "running";
  private currentScore = 0;
  private birdY = 270;
  private vy = 0;
  private pipes: Pipe[] = [];
  private nextSpawnTick = 60;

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

    if (frame.justPressed.has("jump") || frame.justPressed.has("confirm")) {
      this.vy = JUMP;
    }

    this.vy += GRAVITY;
    this.birdY += this.vy;

    if (this.birdY - BIRD_R < 0) {
      this.birdY = BIRD_R;
      this.vy = 0;
    }

    if (this.currentTick >= this.nextSpawnTick) {
      this.spawn();
      this.nextSpawnTick =
        this.currentTick + SPAWN_INTERVAL + this.rng.int(0, 26);
    }

    for (const pipe of this.pipes) {
      pipe.x -= PIPE_SPEED;
      if (!pipe.passed && pipe.x + PIPE_W < BIRD_X) {
        pipe.passed = true;
        this.currentScore += 10;
      }
    }
    this.pipes = this.pipes.filter((pipe) => pipe.x + PIPE_W > -10);

    for (const pipe of this.pipes) {
      if (
        BIRD_X + BIRD_R > pipe.x &&
        BIRD_X - BIRD_R < pipe.x + PIPE_W &&
        (this.birdY - BIRD_R < pipe.gapY ||
          this.birdY + BIRD_R > pipe.gapY + pipe.gapHeight)
      ) {
        this.currentStatus = "over";
        return;
      }
    }

    if (this.birdY + BIRD_R >= this.groundY) {
      this.currentStatus = "over";
    }
  }

  snapshot(): SkySnapshot {
    return {
      tick: this.currentTick,
      status: this.currentStatus,
      score: this.currentScore,
      birdX: BIRD_X,
      birdY: this.birdY,
      birdR: BIRD_R,
      pipes: this.pipes.map((pipe) => ({ ...pipe })),
      pipeWidth: PIPE_W,
      groundY: this.groundY,
      width: this.width,
      height: this.height,
    };
  }

  private resetState(): void {
    this.currentTick = 0;
    this.currentStatus = "running";
    this.currentScore = 0;
    this.birdY = 270;
    this.vy = 0;
    this.pipes = [];
    this.nextSpawnTick = 60;
  }

  private spawn(): void {
    const gapY = this.rng.range(MARGIN, this.groundY - GAP_H - MARGIN);
    this.pipes.push({
      x: this.width + 40,
      gapY,
      gapHeight: GAP_H,
      passed: false,
    });
  }
}
