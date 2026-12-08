import { createRng, type Rng } from "@arcade/game-kit";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

type SimonPhase = "showing" | "input" | "over";

export interface SimonSnapshot {
  tick: number;
  phase: SimonPhase;
  status: "running" | "over";
  won: boolean;
  score: number;
  round: number;
  sequence: number[];
  showIndex: number;
  expected: number;
  activePad: number | null;
}

const PAD_ACTIONS: ActionName[] = ["up", "right", "down", "left"];
const SHOW_TICKS = 34;

/** 西蒙说：记住并复现逐渐变长的四色序列，按错立即结束。 */
export class SimonGame {
  private rng: Rng;
  private currentTick = 0;
  private currentScore = 0;
  private phase: SimonPhase = "showing";
  private sequence: number[] = [];
  private round = 1;
  private showIndex = 0;
  private showTimer = 0;
  private expected = 0;
  private activePad: number | null = null;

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
    return this.phase === "over";
  }

  reset(seed: number): void {
    this.rng = createRng(seed);
    this.resetState();
  }

  step(frame: ActionFrame): void {
    if (this.phase === "over") {
      return;
    }
    this.currentTick += 1;

    if (this.phase === "showing") {
      this.advanceShow();
      return;
    }

    const pressed = PAD_ACTIONS.find((action) => frame.justPressed.has(action));
    if (pressed === undefined) {
      return;
    }

    const pad = PAD_ACTIONS.indexOf(pressed);
    if (pad !== this.sequence[this.expected]) {
      this.phase = "over";
      this.activePad = null;
      return;
    }

    this.expected += 1;
    this.currentScore += 10;
    if (this.expected >= this.sequence.length) {
      this.currentScore += 40;
      this.round += 1;
      this.sequence.push(this.rng.int(0, 3));
      this.phase = "showing";
      this.showIndex = 0;
      this.showTimer = 0;
      this.activePad = null;
      this.expected = 0;
    }
  }

  snapshot(): SimonSnapshot {
    return {
      tick: this.currentTick,
      phase: this.phase,
      status: this.phase === "over" ? "over" : "running",
      won: false,
      score: this.currentScore,
      round: this.round,
      sequence: [...this.sequence],
      showIndex: this.showIndex,
      expected: this.expected,
      activePad: this.activePad,
    };
  }

  private resetState(): void {
    this.currentTick = 0;
    this.currentScore = 0;
    this.phase = "showing";
    this.sequence = [this.rng.int(0, 3)];
    this.round = 1;
    this.showIndex = 0;
    this.showTimer = 0;
    this.expected = 0;
    this.activePad = null;
  }

  private advanceShow(): void {
    this.showTimer += 1;
    if (this.showTimer === 1) {
      this.activePad = this.sequence[this.showIndex] ?? null;
    }
    if (this.showTimer < SHOW_TICKS) {
      return;
    }

    this.activePad = null;
    this.showTimer = 0;
    this.showIndex += 1;
    if (this.showIndex >= this.sequence.length) {
      this.phase = "input";
      this.showIndex = 0;
      this.expected = 0;
    }
  }
}
