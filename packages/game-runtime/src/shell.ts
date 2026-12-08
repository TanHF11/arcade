import type { Capabilities } from "@arcade/bridge";
import { advanceClock, FIXED_STEP_MS, InputRecorder } from "@arcade/game-kit";
import {
  createInput,
  type ActionFrame,
  type InputController,
} from "@arcade/input";
import type { ActionName, InputMode } from "@arcade/shared";

import { createGameRuntime } from "./runtime";
import { resolveHostOrigin } from "./host";

/** 游戏模拟层：只关心固定步长的状态推进。 */
export interface GameSim<S> {
  readonly isOver: boolean;
  readonly tick: number;
  readonly score: number;
  step(frame: ActionFrame): void;
  snapshot(): S;
  reset(seed: number): void;
}

export interface GameShellOptions<S> {
  gameId: string;
  capabilities: Omit<Capabilities, "gameId">;
  createSim: (seed: number) => GameSim<S>;
  render: (
    context: CanvasRenderingContext2D,
    snapshot: S,
    meta: { best: number },
  ) => void;
  /** 从存档 data 读取最佳分，默认读取 `data.best`。 */
  readBest?: (data: unknown) => number;
  /** 生成存档 data，默认 `{ best }`。 */
  getSaveData?: (score: number, best: number) => unknown;
  restartAction?: ActionName;
}

const EMPTY_FRAME: ActionFrame = {
  held: new Set(),
  justPressed: new Set(),
  justReleased: new Set(),
  axis: { x: 0, y: 0 },
};

function defaultReadBest(data: unknown): number {
  if (typeof data !== "object" || data === null) {
    return 0;
  }
  const value = (data as Record<string, unknown>).best;
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/**
 * 游戏通用外壳：DOM、握手、心跳、输入、固定步长、结算与存档。
 * 调用后游戏只需提供模拟与渲染。
 */
export function createGameShell<S>(options: GameShellOptions<S>): void {
  const canvas = document.querySelector<HTMLCanvasElement>("#game");
  const context = canvas?.getContext("2d") ?? null;
  const statusElement = document.querySelector<HTMLParagraphElement>("#status");
  const inputElement = document.querySelector<HTMLParagraphElement>("#input-state");
  const touchControls = document.getElementById("touch-controls");

  const hostOrigin = resolveHostOrigin(
    window.location.search,
    window.parent !== window,
  );

  const setStatus = (text: string): void => {
    if (statusElement !== null) {
      statusElement.textContent = text;
    }
  };

  if (hostOrigin === null) {
    setStatus("独立模式（嵌入主站后开始）");
    return;
  }

  let seed = 0;
  let runId = "";
  let sim: GameSim<S> | null = null;
  let recorder = new InputRecorder();
  let input: InputController | null = null;
  let best = 0;
  let submitted = false;
  let loopStarted = false;
  let accumulator = 0;
  let lastTime = 0;
  let paused = false;
  let lastInputLabel = "";

  const render = (): void => {
    if (sim !== null && context !== null) {
      options.render(context, sim.snapshot(), { best });
    }
  };

  const updateInputLabel = (held: ReadonlySet<ActionName>): void => {
    const text = [...held].sort().join(", ") || "无";
    if (text === lastInputLabel) {
      return;
    }
    lastInputLabel = text;
    if (inputElement !== null) {
      inputElement.textContent = `输入：${text}`;
    }
  };

  const finish = (): void => {
    if (sim === null || submitted || sim.tick === 0) {
      return;
    }
    submitted = true;

    const score = sim.score;
    const durationMs = Math.round(sim.tick * FIXED_STEP_MS);
    const inputMode: InputMode = input?.lastSource ?? "keyboard";
    best = Math.max(best, score);

    runtime.submitResult(
      { runId, score, durationMs, inputMode, completed: true },
      {
        save: {
          schemaVersion: 1,
          data: options.getSaveData?.(score, best) ?? { best },
        },
      },
    );

    setStatus(`结束 · 得分 ${score} · 最佳 ${best} · 按 R 重开`);
  };

  const restart = (): void => {
    if (sim === null) {
      return;
    }
    sim.reset(seed);
    recorder.clear();
    submitted = false;
    accumulator = 0;
    lastTime = performance.now();
    runtime.startRun("normal");
    setStatus("已重新开始");
    render();
  };

  const tick = (now: number): void => {
    const delta = Math.min(now - lastTime, 100);
    lastTime = now;

    const { steps, remainderMs } = advanceClock(accumulator, delta);
    accumulator = remainderMs;

    if (!paused) {
      for (let index = 0; index < steps; index += 1) {
        input?.poll();
        const frame = input?.tracker.consume() ?? EMPTY_FRAME;
        updateInputLabel(frame.held);

        if (sim === null) {
          break;
        }

        if (sim.isOver) {
          if (frame.justPressed.has(options.restartAction ?? "restart")) {
            restart();
          }
          break;
        }

        sim.step(frame);
        recorder.record(sim.tick, frame.justPressed, frame.justReleased);

        if (sim.isOver) {
          finish();
          break;
        }
      }
    }

    render();
    window.requestAnimationFrame(tick);
  };

  const startLoop = (): void => {
    if (loopStarted) {
      return;
    }
    loopStarted = true;
    accumulator = 0;
    lastTime = performance.now();
    window.requestAnimationFrame(tick);
  };

  const runtime = createGameRuntime({
    hostOrigin,
    capabilities: { gameId: options.gameId, ...options.capabilities },
    onInit: (init) => {
      seed = init.seed;
      runId = init.runId;
      best = (options.readBest ?? defaultReadBest)(init.save?.data);
      sim = options.createSim(seed);
      recorder = new InputRecorder();
      submitted = false;
      lastInputLabel = "";
      paused = false;

      input?.stop();
      input = createInput({ map: init.inputMap, touchRoot: touchControls });
      input.start();

      setStatus(`已初始化 · run ${runId.slice(0, 8)} · seed ${seed} · 心跳中`);
      runtime.startRun(init.mode);
      render();
      startLoop();
    },
    onPause: () => {
      paused = true;
      setStatus("已暂停");
    },
    onResume: () => {
      paused = false;
      setStatus("已恢复");
    },
  });

  runtime.start();
}
