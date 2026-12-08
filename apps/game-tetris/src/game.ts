import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";

export type TetrisStatus = "running" | "over";

export interface TetrisCell {
  x: number;
  y: number;
  type: number;
}

export interface TetrisSnapshot {
  tick: number;
  status: TetrisStatus;
  won: boolean;
  score: number;
  lines: number;
  level: number;
  board: number[][];
  active: TetrisCell[];
  ghost: TetrisCell[];
  nextType: number;
}

interface Piece {
  type: number;
  rotation: number;
  x: number;
  y: number;
}

const COLS = 10;
const ROWS = 20;
const SIZE = 4;

const BASE: Record<number, number[][]> = {
  1: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  2: [
    [1, 1, 0, 0],
    [1, 1, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  3: [
    [0, 1, 0, 0],
    [1, 1, 1, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  4: [
    [0, 1, 1, 0],
    [1, 1, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  5: [
    [1, 1, 0, 0],
    [0, 1, 1, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  6: [
    [1, 0, 0, 0],
    [1, 1, 1, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  7: [
    [0, 0, 1, 0],
    [1, 1, 1, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
};

const ROTATIONS: Record<number, number[][][]> = buildRotations();

function buildRotations(): Record<number, number[][][]> {
  const result: Record<number, number[][][]> = {};
  for (const [key, base] of Object.entries(BASE)) {
    const turns: number[][][] = [];
    let current = base;
    for (let turn = 0; turn < 4; turn += 1) {
      turns.push(current);
      current = rotate(current);
    }
    result[Number(key)] = turns;
  }
  return result;
}

function rotate(matrix: number[][]): number[][] {
  return Array.from({ length: SIZE }, (_, y) =>
    Array.from(
      { length: SIZE },
      (_, x) => matrix[SIZE - 1 - x]?.[y] ?? 0,
    ),
  );
}

/** 俄罗斯方块：7-bag 随机、消行计分、每 10 行提速。 */
export class TetrisGame {
  private rng: Rng;
  private currentTick = 0;
  private currentStatus: TetrisStatus = "running";
  private currentScore = 0;
  private lines = 0;
  private board: number[][] = [];
  private bag: number[] = [];
  private piece: Piece = { type: 1, rotation: 0, x: 3, y: 0 };
  private dropTimer = 0;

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

  private get isRunning(): boolean {
    return this.currentStatus === "running";
  }

  reset(seed: number): void {
    this.rng = createRng(seed);
    this.resetState();
  }

  step(frame: ActionFrame): void {
    if (!this.isRunning) {
      return;
    }
    this.currentTick += 1;

    if (frame.justPressed.has("left")) {
      this.shift(-1);
    } else if (frame.justPressed.has("right")) {
      this.shift(1);
    } else if (frame.justPressed.has("up")) {
      this.rotatePiece();
    } else if (frame.justPressed.has("down")) {
      this.softDrop(true);
      this.dropTimer = 0;
    } else if (
      frame.justPressed.has("attack") ||
      frame.justPressed.has("jump")
    ) {
      this.hardDrop();
    }

    if (!this.isRunning) {
      return;
    }

    this.dropTimer += 1;
    const level = this.level;
    const interval = Math.max(6, 36 - level * 3);
    if (this.dropTimer >= interval) {
      this.dropTimer = 0;
      this.softDrop(false);
    }
  }

  snapshot(): TetrisSnapshot {
    const ghost = this.ghostPiece();
    return {
      tick: this.currentTick,
      status: this.currentStatus,
      won: false,
      score: this.currentScore,
      lines: this.lines,
      level: this.level,
      board: this.board.map((row) => [...row]),
      active: this.cells(this.piece),
      ghost: this.cells(ghost),
      nextType: this.bag[0] ?? 1,
    };
  }

  private get level(): number {
    return Math.floor(this.lines / 10) + 1;
  }

  private resetState(): void {
    this.currentTick = 0;
    this.currentStatus = "running";
    this.currentScore = 0;
    this.lines = 0;
    this.dropTimer = 0;
    this.board = Array.from({ length: ROWS }, () =>
      Array.from({ length: COLS }, () => 0),
    );
    this.bag = [];
    this.refillBag();
    this.spawn();
  }

  private refillBag(): void {
    const types = [1, 2, 3, 4, 5, 6, 7];
    for (let index = types.length - 1; index > 0; index -= 1) {
      const swap = this.rng.int(0, index);
      const temporary = types[index] ?? 0;
      types[index] = types[swap] ?? 0;
      types[swap] = temporary;
    }
    this.bag.push(...types);
  }

  private spawn(): void {
    if (this.bag.length === 0) {
      this.refillBag();
    }
    const type = this.bag.shift() ?? 1;
    this.piece = { type, rotation: 0, x: 3, y: 0 };
    if (this.collides(this.piece)) {
      this.currentStatus = "over";
    }
  }

  private shift(dx: number): void {
    const next = { ...this.piece, x: this.piece.x + dx };
    if (!this.collides(next)) {
      this.piece = next;
    }
  }

  private rotatePiece(): void {
    const rotation = (this.piece.rotation + 1) % 4;
    for (const offset of [0, -1, 1, -2, 2]) {
      const next = { ...this.piece, rotation, x: this.piece.x + offset };
      if (!this.collides(next)) {
        this.piece = next;
        return;
      }
    }
  }

  private softDrop(manual: boolean): void {
    const next = { ...this.piece, y: this.piece.y + 1 };
    if (!this.collides(next)) {
      this.piece = next;
      if (manual) {
        this.currentScore += 1;
      }
      return;
    }
    this.lock();
  }

  private hardDrop(): void {
    let distance = 0;
    while (!this.collides({ ...this.piece, y: this.piece.y + 1 })) {
      this.piece = { ...this.piece, y: this.piece.y + 1 };
      distance += 1;
    }
    this.currentScore += distance * 2;
    this.lock();
  }

  private lock(): void {
    for (const cell of this.cells(this.piece)) {
      if (cell.y >= 0 && cell.y < ROWS && cell.x >= 0 && cell.x < COLS) {
        const row = this.board[cell.y];
        if (row !== undefined) {
          row[cell.x] = this.piece.type;
        }
      }
    }

    const remaining = this.board.filter((row) => row.some((value) => value === 0));
    const cleared = ROWS - remaining.length;
    while (remaining.length < ROWS) {
      remaining.unshift(Array.from({ length: COLS }, () => 0));
    }
    this.board = remaining;

    if (cleared > 0) {
      const table = [0, 100, 300, 500, 800];
      this.currentScore += table[cleared] ?? 800;
      this.lines += cleared;
    }

    this.dropTimer = 0;
    this.spawn();
  }

  private collides(piece: Piece): boolean {
    for (const cell of this.cells(piece)) {
      if (cell.x < 0 || cell.x >= COLS || cell.y >= ROWS) {
        return true;
      }
      if (cell.y >= 0) {
        const row = this.board[cell.y];
        if (row !== undefined && row[cell.x] !== 0) {
          return true;
        }
      }
    }
    return false;
  }

  private cells(piece: Piece): TetrisCell[] {
    const matrix = ROTATIONS[piece.type]?.[piece.rotation] ?? [];
    const result: TetrisCell[] = [];
    for (let y = 0; y < SIZE; y += 1) {
      const row = matrix[y];
      if (row === undefined) {
        continue;
      }
      for (let x = 0; x < SIZE; x += 1) {
        if (row[x] === 1) {
          result.push({
            x: piece.x + x,
            y: piece.y + y,
            type: piece.type,
          });
        }
      }
    }
    return result;
  }

  private ghostPiece(): Piece {
    let ghost = { ...this.piece };
    while (!this.collides({ ...ghost, y: ghost.y + 1 })) {
      ghost = { ...ghost, y: ghost.y + 1 };
    }
    return ghost;
  }
}
