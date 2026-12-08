import type { ActionFrame } from "@arcade/input";

export type Connect4Status = "running" | "over";
export type Connect4Turn = "player" | "ai";

export interface Connect4Snapshot {
  tick: number;
  status: Connect4Status;
  won: boolean;
  score: number;
  moves: number;
  board: number[][];
  cursor: number;
  turn: Connect4Turn;
  lastAiColumn: number | null;
}

const COLS = 7;
const ROWS = 6;
const PLAYER = 1;
const AI = 2;

/** 四子棋：玩家先手，AI 会优先取胜/封堵，再按窗口评分选列。 */
export class Connect4Game {
  private currentTick = 0;
  private status: Connect4Status = "running";
  private currentScore = 0;
  private moves = 0;
  private board: number[][] = [];
  private cursor = 3;
  private turn: Connect4Turn = "player";
  private lastAiColumn: number | null = null;
  private won = false;

  constructor(_seed: number, initialBoard?: number[][]) {
    this.resetState(initialBoard);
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

  reset(_seed: number): void {
    this.resetState();
  }

  step(frame: ActionFrame): void {
    if (this.status === "over") {
      return;
    }
    this.currentTick += 1;

    if (this.turn === "player") {
      if (frame.justPressed.has("left")) {
        this.cursor = Math.max(0, this.cursor - 1);
      }
      if (frame.justPressed.has("right")) {
        this.cursor = Math.min(COLS - 1, this.cursor + 1);
      }
      if (frame.justPressed.has("attack") || frame.justPressed.has("jump")) {
        this.play(this.cursor, PLAYER);
      }
      return;
    }

    const column = this.chooseAiColumn();
    this.lastAiColumn = column;
    this.play(column, AI);
  }

  snapshot(): Connect4Snapshot {
    return {
      tick: this.currentTick,
      status: this.status,
      won: this.won,
      score: this.currentScore,
      moves: this.moves,
      board: this.board.map((row) => [...row]),
      cursor: this.cursor,
      turn: this.turn,
      lastAiColumn: this.lastAiColumn,
    };
  }

  private resetState(initialBoard?: number[][]): void {
    this.currentTick = 0;
    this.status = "running";
    this.currentScore = 0;
    this.moves = 0;
    this.cursor = 3;
    this.turn = "player";
    this.lastAiColumn = null;
    this.won = false;

    if (initialBoard === undefined) {
      this.board = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => 0),
      );
    } else {
      this.board = Array.from({ length: ROWS }, (_, y) =>
        Array.from({ length: COLS }, (_, x) => initialBoard[y]?.[x] ?? 0),
      );
    }
  }

  private play(column: number, player: number): void {
    if (this.status === "over") {
      return;
    }
    const row = this.dropRow(column);
    if (row < 0) {
      return;
    }

    const target = this.board[row];
    if (target === undefined) {
      return;
    }
    target[column] = player;
    this.moves += 1;

    if (this.hasFour(player)) {
      this.status = "over";
      if (player === PLAYER) {
        this.won = true;
        this.currentScore = Math.max(100, 1000 - this.moves * 10);
      } else {
        this.currentScore = 0;
      }
      return;
    }

    if (this.isFull()) {
      this.status = "over";
      this.currentScore = 300;
      return;
    }

    this.turn = player === PLAYER ? "ai" : "player";
  }

  private chooseAiColumn(): number {
    const valid = this.validColumns();
    if (valid.length === 0) {
      return 3;
    }

    const winning = valid.find((column) => this.wouldWin(column, AI));
    if (winning !== undefined) {
      return winning;
    }
    const blocking = valid.find((column) => this.wouldWin(column, PLAYER));
    if (blocking !== undefined) {
      return blocking;
    }

    let best = valid[0] ?? 3;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const column of valid) {
      const score = this.scoreColumn(column, AI);
      if (score > bestScore) {
        bestScore = score;
        best = column;
      }
    }
    return best;
  }

  private scoreColumn(column: number, player: number): number {
    const row = this.dropRow(column);
    if (row < 0) {
      return Number.NEGATIVE_INFINITY;
    }
    const target = this.board[row];
    if (target === undefined) {
      return Number.NEGATIVE_INFINITY;
    }

    target[column] = player;
    let score = 4 - Math.abs(3 - column);

    for (const window of this.windows()) {
      let mine = 0;
      let theirs = 0;
      for (const { x, y } of window) {
        const value = this.board[y]?.[x] ?? 0;
        if (value === player) {
          mine += 1;
        } else if (value !== 0) {
          theirs += 1;
        }
      }
      if (mine > 0 && theirs === 0) {
        score += 10 ** mine;
      }
      if (theirs > 0 && mine === 0) {
        score -= 10 ** theirs;
      }
    }

    target[column] = 0;
    return score;
  }

  private wouldWin(column: number, player: number): boolean {
    const row = this.dropRow(column);
    if (row < 0) {
      return false;
    }
    const target = this.board[row];
    if (target === undefined) {
      return false;
    }
    target[column] = player;
    const result = this.hasFour(player);
    target[column] = 0;
    return result;
  }

  private hasFour(player: number): boolean {
    for (const window of this.windows()) {
      if (
        window.every(({ x, y }) => this.board[y]?.[x] === player)
      ) {
        return true;
      }
    }
    return false;
  }

  private windows(): Array<Array<{ x: number; y: number }>> {
    const result: Array<Array<{ x: number; y: number }>> = [];
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        for (const [dx, dy] of [
          [1, 0],
          [0, 1],
          [1, 1],
          [1, -1],
        ] as const) {
          const endX = x + dx * 3;
          const endY = y + dy * 3;
          if (endX < 0 || endX >= COLS || endY < 0 || endY >= ROWS) {
            continue;
          }
          result.push(
            Array.from({ length: 4 }, (_, index) => ({
              x: x + dx * index,
              y: y + dy * index,
            })),
          );
        }
      }
    }
    return result;
  }

  private validColumns(): number[] {
    const result: number[] = [];
    for (let column = 0; column < COLS; column += 1) {
      if (this.dropRow(column) >= 0) {
        result.push(column);
      }
    }
    return result;
  }

  private dropRow(column: number): number {
    for (let row = ROWS - 1; row >= 0; row -= 1) {
      if ((this.board[row]?.[column] ?? -1) === 0) {
        return row;
      }
    }
    return -1;
  }

  private isFull(): boolean {
    return this.validColumns().length === 0;
  }
}
