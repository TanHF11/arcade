import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Hazard extends Rect {
  speed: number;
}

export interface Coin extends Rect {
  speed: number;
}

export type GameStatus = "running" | "over";

export interface GameSnapshot {
  tick: number;
  status: GameStatus;
  score: number;
  player: Rect;
  hazards: Hazard[];
  coins: Coin[];
  width: number;
  height: number;
}

export interface DemoGameOptions {
  seed: number;
  width?: number;
  height?: number;
}

const PLAYER_SIZE = 28;
const PLAYER_SPEED = 5.5;
const HAZARD_SIZE = 34;
const COIN_SIZE = 18;
const HAZARD_SPEED = 2.6;
const COIN_SPEED = 1.8;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * 确定性小游戏：左右/上下移动躲避红块、吃金币。
 * 只由固定步长、种子和输入决定，不使用 Math.random/Date.now。
 */
export class DemoGame {
  readonly width: number;
  readonly height: number;

  private rng: Rng;
  private currentTick = 0;
  private currentStatus: GameStatus = "running";
  private currentScore = 0;
  private player: Rect;
  private hazards: Hazard[] = [];
  private coins: Coin[] = [];
  private nextHazardTick = 50;
  private nextCoinTick = 90;

  constructor(options: DemoGameOptions) {
    this.width = options.width ?? 960;
    this.height = options.height ?? 540;
    this.rng = createRng(options.seed);
    this.player = this.createPlayer();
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
    this.currentTick = 0;
    this.currentStatus = "running";
    this.currentScore = 0;
    this.player = this.createPlayer();
    this.hazards = [];
    this.coins = [];
    this.nextHazardTick = 50;
    this.nextCoinTick = 90;
  }

  /** 推进一个固定逻辑步。 */
  step(frame: ActionFrame): void {
    if (this.currentStatus === "over") {
      return;
    }

    this.currentTick += 1;
    this.currentScore += 1;

    this.movePlayer(frame);
    this.spawn();
    this.advanceEntities();
    this.collectCoins();
    this.checkCollisions();
  }

  snapshot(): GameSnapshot {
    return {
      tick: this.currentTick,
      status: this.currentStatus,
      score: this.currentScore,
      player: { ...this.player },
      hazards: this.hazards.map((hazard) => ({ ...hazard })),
      coins: this.coins.map((coin) => ({ ...coin })),
      width: this.width,
      height: this.height,
    };
  }

  private createPlayer(): Rect {
    return {
      x: this.width / 2 - PLAYER_SIZE / 2,
      y: this.height - 70,
      w: PLAYER_SIZE,
      h: PLAYER_SIZE,
    };
  }

  private movePlayer(frame: ActionFrame): void {
    const left = frame.held.has("left") ? 1 : 0;
    const right = frame.held.has("right") ? 1 : 0;
    const up = frame.held.has("up") ? 1 : 0;
    const down = frame.held.has("down") ? 1 : 0;

    let dx = frame.axis.x !== 0 ? frame.axis.x : right - left;
    let dy = frame.axis.y !== 0 ? frame.axis.y : down - up;

    const length = Math.hypot(dx, dy);
    if (length > 1) {
      dx /= length;
      dy /= length;
    }

    this.player.x = clamp(
      this.player.x + dx * PLAYER_SPEED,
      0,
      this.width - this.player.w,
    );
    this.player.y = clamp(
      this.player.y + dy * PLAYER_SPEED,
      0,
      this.height - this.player.h,
    );
  }

  private spawn(): void {
    if (this.currentTick >= this.nextHazardTick) {
      const x = this.rng.range(12, this.width - HAZARD_SIZE - 12);
      const speed = HAZARD_SPEED + Math.min(this.currentTick / 2400, 2.5);
      this.hazards.push({
        x,
        y: -HAZARD_SIZE,
        w: HAZARD_SIZE,
        h: HAZARD_SIZE,
        speed,
      });
      this.nextHazardTick =
        this.currentTick + Math.max(16, 52 - Math.floor(this.currentTick / 300));
    }

    if (this.currentTick >= this.nextCoinTick) {
      const x = this.rng.range(20, this.width - COIN_SIZE - 20);
      this.coins.push({
        x,
        y: -COIN_SIZE,
        w: COIN_SIZE,
        h: COIN_SIZE,
        speed: COIN_SPEED,
      });
      this.nextCoinTick = this.currentTick + 70 + this.rng.int(0, 40);
    }
  }

  private advanceEntities(): void {
    for (const hazard of this.hazards) {
      hazard.y += hazard.speed;
    }
    this.hazards = this.hazards.filter(
      (hazard) => hazard.y < this.height + hazard.h,
    );

    for (const coin of this.coins) {
      coin.y += coin.speed;
    }
    this.coins = this.coins.filter((coin) => coin.y < this.height + coin.h);
  }

  private collectCoins(): void {
    const collected = new Set<Coin>();
    for (const coin of this.coins) {
      if (overlaps(this.player, coin)) {
        this.currentScore += 50;
        collected.add(coin);
      }
    }

    if (collected.size > 0) {
      this.coins = this.coins.filter((coin) => !collected.has(coin));
    }
  }

  private checkCollisions(): void {
    for (const hazard of this.hazards) {
      if (overlaps(this.player, hazard)) {
        this.currentStatus = "over";
        return;
      }
    }
  }
}
