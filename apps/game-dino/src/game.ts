import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export interface DinoObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  passed: boolean;
}

export interface DinoSnapshot {
  tick: number;
  status: "running" | "over";
  won: boolean;
  score: number;
  distance: number;
  speed: number;
  dinoX: number;
  dinoY: number;
  dinoW: number;
  dinoH: number;
  onGround: boolean;
  groundY: number;
  obstacles: DinoObstacle[];
  width: number;
  height: number;
}

const WIDTH = 960;
const HEIGHT = 540;
const GROUND_Y = 442;
const DINO_W = 38;
const DINO_H = 48;
const DINO_X = 126;
const GRAVITY = 0.9;
const JUMP_VELOCITY = -15.5;

/** 无尽跑酷：跳过仙人掌，速度随距离提升，撞到即结束。 */
export class DinoGame {
  readonly width = WIDTH;
  readonly height = HEIGHT;

  private rng: Rng;
  private currentTick = 0;
  private status: "running" | "over" = "running";
  private currentScore = 0;
  private distance = 0;
  private speed = 6;
  private dinoY = GROUND_Y - DINO_H;
  private vy = 0;
  private onGround = true;
  private obstacles: DinoObstacle[] = [];
  private spawnTimer = 72;
  private passed = 0;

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
    this.speed = Math.min(11, 6 + this.currentTick * 0.0006);
    this.distance += this.speed;
    this.currentScore = Math.floor(this.distance / 10) + this.passed * 10;

    if (
      this.onGround &&
      (frame.justPressed.has("jump") || frame.justPressed.has("up"))
    ) {
      this.vy = JUMP_VELOCITY;
      this.onGround = false;
    }

    this.vy += GRAVITY;
    this.dinoY += this.vy;
    if (this.dinoY >= GROUND_Y - DINO_H) {
      this.dinoY = GROUND_Y - DINO_H;
      this.vy = 0;
      this.onGround = true;
    }

    for (const obstacle of this.obstacles) {
      obstacle.x -= this.speed;
      if (!obstacle.passed && obstacle.x + obstacle.w < DINO_X) {
        obstacle.passed = true;
        this.passed += 1;
      }
    }
    this.obstacles = this.obstacles.filter((obstacle) => obstacle.x + obstacle.w > -10);

    this.spawnTimer -= 1;
    if (this.spawnTimer <= 0) {
      this.spawnObstacle();
      this.spawnTimer = Math.max(38, 96 - this.speed * 3) + this.rng.int(0, 32);
    }

    this.checkCollision();
  }

  snapshot(): DinoSnapshot {
    return {
      tick: this.currentTick,
      status: this.status,
      won: false,
      score: this.currentScore,
      distance: Math.floor(this.distance),
      speed: this.speed,
      dinoX: DINO_X,
      dinoY: this.dinoY,
      dinoW: DINO_W,
      dinoH: DINO_H,
      onGround: this.onGround,
      groundY: GROUND_Y,
      obstacles: this.obstacles.map((obstacle) => ({ ...obstacle })),
      width: this.width,
      height: this.height,
    };
  }

  private resetState(): void {
    this.currentTick = 0;
    this.status = "running";
    this.currentScore = 0;
    this.distance = 0;
    this.speed = 6;
    this.dinoY = GROUND_Y - DINO_H;
    this.vy = 0;
    this.onGround = true;
    this.obstacles = [];
    this.spawnTimer = 72;
    this.passed = 0;
  }

  private spawnObstacle(): void {
    const height = this.rng.int(38, 66);
    const width = this.rng.int(22, 38);
    this.obstacles.push({
      x: WIDTH + 20,
      y: GROUND_Y - height,
      w: width,
      h: height,
      passed: false,
    });
  }

  private checkCollision(): void {
    const left = DINO_X + 5;
    const right = DINO_X + DINO_W - 5;
    const top = this.dinoY + 4;
    const bottom = this.dinoY + DINO_H;

    for (const obstacle of this.obstacles) {
      if (
        right > obstacle.x &&
        left < obstacle.x + obstacle.w &&
        bottom > obstacle.y &&
        top < obstacle.y + obstacle.h
      ) {
        this.status = "over";
        return;
      }
    }
  }
}
