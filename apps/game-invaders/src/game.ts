import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export interface Invader {
  x: number;
  y: number;
  w: number;
  h: number;
  alive: boolean;
  row: number;
}

export interface InvaderBullet {
  x: number;
  y: number;
  vy: number;
}

export interface InvaderBomb {
  x: number;
  y: number;
}

export interface InvadersSnapshot {
  tick: number;
  status: "running" | "over";
  won: boolean;
  score: number;
  lives: number;
  playerX: number;
  playerY: number;
  bullets: InvaderBullet[];
  bombs: InvaderBomb[];
  invaders: Invader[];
  width: number;
  height: number;
}

const WIDTH = 960;
const HEIGHT = 540;
const PLAYER_Y = 494;
const PLAYER_W = 38;
const PLAYER_H = 18;
const COLS = 8;
const ROWS = 4;
const INVADER_W = 38;
const INVADER_H = 24;
const GAP_X = 18;
const GAP_Y = 14;

export class InvadersGame {
  readonly width = WIDTH;
  readonly height = HEIGHT;

  private rng: Rng;
  private currentTick = 0;
  private status: "running" | "over" = "running";
  private currentScore = 0;
  private lives = 3;
  private playerX = WIDTH / 2 - PLAYER_W / 2;
  private bullets: InvaderBullet[] = [];
  private bombs: InvaderBomb[] = [];
  private invaders: Invader[] = [];
  private direction = 1;
  private fireTimer = 0;
  private bombTimer = 70;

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
    this.fireTimer = Math.max(0, this.fireTimer - 1);
    this.bombTimer -= 1;

    let direction = frame.axis.x;
    if (frame.held.has("left")) {
      direction -= 1;
    }
    if (frame.held.has("right")) {
      direction += 1;
    }
    direction = Math.max(-1, Math.min(1, direction));
    this.playerX = Math.max(
      14,
      Math.min(WIDTH - PLAYER_W - 14, this.playerX + direction * 8),
    );

    if (
      (frame.justPressed.has("attack") || frame.justPressed.has("jump")) &&
      this.fireTimer === 0
    ) {
      this.bullets.push({
        x: this.playerX + PLAYER_W / 2,
        y: PLAYER_Y - 8,
        vy: -10,
      });
      this.fireTimer = 12;
    }

    this.moveBullets();
    this.moveInvaders();
    this.moveBombs();

    if (this.invaders.every((invader) => !invader.alive)) {
      this.status = "over";
      this.currentScore += 300;
    }
  }

  snapshot(): InvadersSnapshot {
    return {
      tick: this.currentTick,
      status: this.status,
      won: this.status === "over" && this.invaders.every((invader) => !invader.alive),
      score: this.currentScore,
      lives: this.lives,
      playerX: this.playerX,
      playerY: PLAYER_Y,
      bullets: this.bullets.map((bullet) => ({ ...bullet })),
      bombs: this.bombs.map((bomb) => ({ ...bomb })),
      invaders: this.invaders.map((invader) => ({ ...invader })),
      width: this.width,
      height: this.height,
    };
  }

  private resetState(): void {
    this.currentTick = 0;
    this.status = "running";
    this.currentScore = 0;
    this.lives = 3;
    this.playerX = WIDTH / 2 - PLAYER_W / 2;
    this.bullets = [];
    this.bombs = [];
    this.direction = 1;
    this.fireTimer = 0;
    this.bombTimer = 70;
    this.invaders = [];

    const left = (WIDTH - (COLS * INVADER_W + (COLS - 1) * GAP_X)) / 2;
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        this.invaders.push({
          x: left + col * (INVADER_W + GAP_X),
          y: 88 + row * (INVADER_H + GAP_Y),
          w: INVADER_W,
          h: INVADER_H,
          alive: true,
          row,
        });
      }
    }
  }

  private moveBullets(): void {
    this.bullets = this.bullets
      .map((bullet) => ({ ...bullet, y: bullet.y + bullet.vy }))
      .filter((bullet) => bullet.y > -20);

    for (const bullet of this.bullets) {
      for (const invader of this.invaders) {
        if (
          invader.alive &&
          bullet.x >= invader.x &&
          bullet.x <= invader.x + invader.w &&
          bullet.y >= invader.y &&
          bullet.y <= invader.y + invader.h
        ) {
          invader.alive = false;
          this.currentScore += 10;
          bullet.y = -100;
          break;
        }
      }
    }
    this.bullets = this.bullets.filter((bullet) => bullet.y > -20);
  }

  private moveInvaders(): void {
    const alive = this.invaders.filter((invader) => invader.alive);
    if (alive.length === 0) {
      return;
    }

    const minX = Math.min(...alive.map((invader) => invader.x));
    const maxX = Math.max(...alive.map((invader) => invader.x + invader.w));
    if (minX < 16 || maxX > WIDTH - 16) {
      this.direction *= -1;
      for (const invader of alive) {
        invader.y += 14;
      }
    }

    const speed = 1.1 + (COLS * ROWS - alive.length) * 0.025;
    for (const invader of alive) {
      invader.x += this.direction * speed;
    }

    const lowest = Math.max(...alive.map((invader) => invader.y + invader.h));
    if (lowest >= PLAYER_Y - 12) {
      this.status = "over";
    }
  }

  private moveBombs(): void {
    this.bombs = this.bombs
      .map((bomb) => ({ ...bomb, y: bomb.y + 4 }))
      .filter((bomb) => bomb.y < HEIGHT);

    for (const bomb of this.bombs) {
      if (
        bomb.x >= this.playerX &&
        bomb.x <= this.playerX + PLAYER_W &&
        bomb.y >= PLAYER_Y &&
        bomb.y <= PLAYER_Y + PLAYER_H
      ) {
        bomb.y = HEIGHT + 10;
        this.lives -= 1;
        if (this.lives <= 0) {
          this.status = "over";
        }
      }
    }
    this.bombs = this.bombs.filter((bomb) => bomb.y < HEIGHT + 5);

    if (this.bombTimer > 0) {
      return;
    }
    this.bombTimer = Math.max(42, 92 - Math.floor(this.currentScore / 30));

    const alive = this.invaders.filter((invader) => invader.alive);
    const shooter = alive[this.rng.int(0, Math.max(0, alive.length - 1))];
    if (shooter !== undefined) {
      this.bombs.push({
        x: shooter.x + shooter.w / 2,
        y: shooter.y + shooter.h,
      });
    }
  }
}
