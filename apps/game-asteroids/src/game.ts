import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export interface Asteroid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  radius: number;
  spin: number;
}

export interface AsteroidBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl: number;
}

export interface Ship {
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
}

export interface AsteroidsSnapshot {
  tick: number;
  status: "running" | "over";
  won: boolean;
  score: number;
  lives: number;
  wave: number;
  ship: Ship;
  bullets: AsteroidBullet[];
  asteroids: Asteroid[];
  invulnerable: number;
  width: number;
  height: number;
}

const WIDTH = 960;
const HEIGHT = 540;
const SHIP_RADIUS = 16;

export class AsteroidsGame {
  readonly width = WIDTH;
  readonly height = HEIGHT;

  private rng: Rng;
  private currentTick = 0;
  private status: "running" | "over" = "running";
  private currentScore = 0;
  private lives = 3;
  private wave = 1;
  private ship: Ship = { x: WIDTH / 2, y: HEIGHT / 2, angle: -Math.PI / 2, vx: 0, vy: 0 };
  private bullets: AsteroidBullet[] = [];
  private asteroids: Asteroid[] = [];
  private invulnerable = 120;
  private fireTimer = 0;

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
    this.invulnerable = Math.max(0, this.invulnerable - 1);

    let rotation = frame.axis.x;
    if (frame.held.has("left")) {
      rotation -= 1;
    }
    if (frame.held.has("right")) {
      rotation += 1;
    }
    this.ship.angle += Math.max(-1, Math.min(1, rotation)) * 0.08;

    if (frame.held.has("up") || frame.held.has("jump")) {
      this.ship.vx += Math.cos(this.ship.angle) * 0.16;
      this.ship.vy += Math.sin(this.ship.angle) * 0.16;
    }

    const speed = Math.hypot(this.ship.vx, this.ship.vy);
    if (speed > 7) {
      this.ship.vx = (this.ship.vx / speed) * 7;
      this.ship.vy = (this.ship.vy / speed) * 7;
    }
    this.ship.vx *= 0.992;
    this.ship.vy *= 0.992;
    this.ship.x = wrap(this.ship.x + this.ship.vx, WIDTH);
    this.ship.y = wrap(this.ship.y + this.ship.vy, HEIGHT);

    if (frame.justPressed.has("attack") && this.fireTimer === 0) {
      this.bullets.push({
        x: this.ship.x + Math.cos(this.ship.angle) * 20,
        y: this.ship.y + Math.sin(this.ship.angle) * 20,
        vx: Math.cos(this.ship.angle) * 10 + this.ship.vx,
        vy: Math.sin(this.ship.angle) * 10 + this.ship.vy,
        ttl: 64,
      });
      this.fireTimer = 9;
    }

    this.moveBullets();
    this.moveAsteroids();
    this.checkShipCollision();

    if (this.asteroids.length === 0) {
      this.wave += 1;
      this.currentScore += 100;
      this.spawnWave();
    }
  }

  snapshot(): AsteroidsSnapshot {
    return {
      tick: this.currentTick,
      status: this.status,
      won: false,
      score: this.currentScore,
      lives: this.lives,
      wave: this.wave,
      ship: { ...this.ship },
      bullets: this.bullets.map((bullet) => ({ ...bullet })),
      asteroids: this.asteroids.map((asteroid) => ({ ...asteroid })),
      invulnerable: this.invulnerable,
      width: this.width,
      height: this.height,
    };
  }

  private resetState(): void {
    this.currentTick = 0;
    this.status = "running";
    this.currentScore = 0;
    this.lives = 3;
    this.wave = 1;
    this.ship = { x: WIDTH / 2, y: HEIGHT / 2, angle: -Math.PI / 2, vx: 0, vy: 0 };
    this.bullets = [];
    this.asteroids = [];
    this.invulnerable = 120;
    this.fireTimer = 0;
    this.spawnWave();
  }

  private spawnWave(): void {
    const count = Math.min(9, 3 + this.wave);
    for (let index = 0; index < count; index += 1) {
      const edge = this.rng.int(0, 3);
      const x = edge === 0 ? 20 : edge === 1 ? WIDTH - 20 : this.rng.int(80, WIDTH - 80);
      const y = edge === 2 ? 20 : edge === 3 ? HEIGHT - 20 : this.rng.int(80, HEIGHT - 80);
      const angle = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(0.8, 1.8) + this.wave * 0.1;
      this.asteroids.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3,
        radius: 46,
        spin: this.rng.range(-0.04, 0.04),
      });
    }
  }

  private moveBullets(): void {
    this.bullets = this.bullets
      .map((bullet) => ({
        ...bullet,
        x: wrap(bullet.x + bullet.vx, WIDTH),
        y: wrap(bullet.y + bullet.vy, HEIGHT),
        ttl: bullet.ttl - 1,
      }))
      .filter((bullet) => bullet.ttl > 0);

    for (const bullet of this.bullets) {
      for (let index = 0; index < this.asteroids.length; index += 1) {
        const asteroid = this.asteroids[index];
        if (asteroid === undefined || bullet.ttl <= 0) {
          continue;
        }
        if (distance(bullet, asteroid) <= asteroid.radius) {
          bullet.ttl = 0;
          this.asteroids.splice(index, 1);
          this.currentScore += asteroid.size * 20;
          this.splitAsteroid(asteroid);
          break;
        }
      }
    }
    this.bullets = this.bullets.filter((bullet) => bullet.ttl > 0);
  }

  private splitAsteroid(asteroid: Asteroid): void {
    if (asteroid.size <= 1) {
      return;
    }
    const size = asteroid.size - 1;
    for (const direction of [-0.55, 0.55]) {
      const angle = Math.atan2(asteroid.vy, asteroid.vx) + direction;
      const speed = Math.hypot(asteroid.vx, asteroid.vy) * 1.35;
      this.asteroids.push({
        x: asteroid.x,
        y: asteroid.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size,
        radius: size * 16,
        spin: -asteroid.spin,
      });
    }
  }

  private moveAsteroids(): void {
    for (const asteroid of this.asteroids) {
      asteroid.x = wrap(asteroid.x + asteroid.vx, WIDTH);
      asteroid.y = wrap(asteroid.y + asteroid.vy, HEIGHT);
    }
  }

  private checkShipCollision(): void {
    if (this.invulnerable > 0) {
      return;
    }
    for (const asteroid of this.asteroids) {
      if (distance(this.ship, asteroid) <= asteroid.radius + SHIP_RADIUS * 0.6) {
        this.lives -= 1;
        this.invulnerable = 100;
        this.ship = {
          x: WIDTH / 2,
          y: HEIGHT / 2,
          angle: -Math.PI / 2,
          vx: 0,
          vy: 0,
        };
        if (this.lives <= 0) {
          this.status = "over";
        }
        return;
      }
    }
  }
}

function wrap(value: number, size: number): number {
  return ((value % size) + size) % size;
}

function distance(
  a: { x: number; y: number },
  b: { x: number; y: number; radius?: number },
): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
