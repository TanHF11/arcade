import { advanceClock, checksum, FIXED_STEP_MS, InputRecorder } from "@arcade/game-kit";
import type { ReplayRecord } from "@arcade/bridge";
import {
  createInput,
  type ActionFrame,
  type InputController,
} from "@arcade/input";
import {
  PROTOCOL_VERSION,
  type ActionName,
  type InputMode,
} from "@arcade/shared";

import { resolveHostOrigin } from "./host";
import { createGameRuntime, type GameRuntime } from "./runtime";

export interface ArcadeGame<TSnapshot> {
  readonly tick: number;
  readonly score: number;
  readonly isOver: boolean;
  step(frame: ActionFrame): void;
  snapshot(): TSnapshot;
  reset(seed: number): void;
}

export interface ArcadeRenderMeta {
  best: number;
}

export interface ArcadeGameConfig<TSnapshot> {
  gameId: string;
  version?: string;
  inputModes?: InputMode[];
  canvas: { width: number; height: number };
  create(seed: number): ArcadeGame<TSnapshot>;
  render(
    context: CanvasRenderingContext2D,
    snapshot: TSnapshot,
    meta: ArcadeRenderMeta,
  ): void;
  /** 每帧状态文案；默认显示当前分与最高分。 */
  status?(snapshot: TSnapshot, best: number): string;
  /** 上报分数；默认用游戏自身的 score。 */
  score?(snapshot: TSnapshot): number;
  /** 从存档里读最高分；默认读 data.best。 */
  bestFromSave?(data: unknown): number;
  /** 是否支持确定性回放；默认开启。 */
  supportsReplay?: boolean;
}

const EMPTY_FRAME: ActionFrame = {
  held: new Set(),
  justPressed: new Set(),
  justReleased: new Set(),
  axis: { x: 0, y: 0 },
};

/**
 * 通用游戏启动器：处理握手、固定步长、输入、暂停、存档、重开与结果上报。
 * 新游戏只需要提供确定性的 sim 与 render，避免复制运行时样板代码。
 */
export function startArcadeGame<TSnapshot>(
  config: ArcadeGameConfig<TSnapshot>,
): void {
  const statusElement = document.querySelector<HTMLParagraphElement>("#status");
  const inputElement =
    document.querySelector<HTMLParagraphElement>("#input-state");
  const touchControls = document.getElementById("touch-controls");
  const canvas = document.querySelector<HTMLCanvasElement>("#game");
  const context = canvas?.getContext("2d") ?? null;

  const hostOrigin = resolveHostOrigin(
    window.location.search,
    window.parent !== window,
  );

  const setStatus = (text: string): void => {
    if (statusElement !== null && statusElement.textContent !== text) {
      statusElement.textContent = text;
    }
  };

  if (hostOrigin === null) {
    setStatus(`协议 v${PROTOCOL_VERSION} · 独立模式（未嵌入主站）`);
    if (canvas !== null && context !== null) {
      context.fillStyle = "#0b0e14";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#8b98a9";
      context.font = "24px ui-monospace, monospace";
      context.textAlign = "center";
      context.fillText(
        "嵌入主站后开始游戏",
        canvas.width / 2,
        canvas.height / 2,
      );
      context.textAlign = "start";
    }
    return;
  }

  setStatus(`协议 v${PROTOCOL_VERSION} · 等待主站握手`);

  let seed = 0;
  let runId = "";
  let game: ArcadeGame<TSnapshot> | undefined;
  let recorder = new InputRecorder();
  let inputController: InputController | undefined;
  let bestScore = 0;
  let runSubmitted = false;
  let loopStarted = false;
  let lastInputLabel = "";
  let accumulator = 0;
  let lastTime = 0;
  let replayMode = false;
  let replayFinished = false;
  let replayLog: ReplayRecord["inputLog"] = [];
  let replayIndex = 0;
  let replayTotalTicks = 0;
  let replayHeld = new Set<ActionName>();

  const readBest = (save: { data: unknown } | null): number => {
    if (save === null) {
      return 0;
    }
    if (config.bestFromSave !== undefined) {
      return config.bestFromSave(save.data);
    }
    if (typeof save.data !== "object" || save.data === null) {
      return 0;
    }
    const value = (save.data as Record<string, unknown>).best;
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  };

  const detectInputMode = (): InputMode =>
    inputController?.lastSource ?? "keyboard";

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

  const drawOverlay = (score: number, won: boolean, replay: boolean): void => {
    if (context === null || canvas === null) {
      return;
    }
    context.fillStyle = "rgba(8, 11, 16, 0.74)";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.textAlign = "center";
    context.fillStyle = replay ? "#a78bfa" : won ? "#5eead4" : "#f87171";
    context.font = "bold 56px ui-monospace, monospace";
    context.fillText(
      replay ? "REPLAY END" : won ? "CLEAR!" : "GAME OVER",
      canvas.width / 2,
      canvas.height / 2 - 20,
    );
    context.fillStyle = "#e6edf3";
    context.font = "22px ui-monospace, monospace";
    context.fillText(
      replay
        ? `回放结束 · 得分 ${score}`
        : `得分 ${score} · 按 R 重新开始`,
      canvas.width / 2,
      canvas.height / 2 + 36,
    );
    context.textAlign = "start";
  };

  function render(): void {
    if (game === undefined) {
      return;
    }
    const snapshot = game.snapshot();
    if (context !== null) {
      context.clearRect(0, 0, config.canvas.width, config.canvas.height);
      config.render(context, snapshot, { best: bestScore });
      if (game.isOver || replayFinished) {
        drawOverlay(
          config.score?.(snapshot) ?? game.score,
          readWon(snapshot),
          replayMode,
        );
      }
    }

    if (replayMode) {
      setStatus(
        replayFinished || game.isOver
          ? `回放结束 · 得分 ${config.score?.(snapshot) ?? game.score}`
          : `回放中 · 得分 ${config.score?.(snapshot) ?? game.score}`,
      );
    } else if (game.isOver) {
      setStatus(
        `游戏结束 · 得分 ${config.score?.(snapshot) ?? game.score} · 按 R 重开`,
      );
    } else {
      setStatus(
        config.status?.(snapshot, bestScore) ??
          `得分 ${game.score} · 最高 ${bestScore}`,
      );
    }
  }

  function finishRun(): void {
    if (game === undefined || game.tick === 0 || runSubmitted) {
      return;
    }
    runSubmitted = true;

    const snapshot = game.snapshot();
    const score = config.score?.(snapshot) ?? game.score;
    const durationMs = Math.round(game.tick * FIXED_STEP_MS);
    const inputMode = detectInputMode();
    bestScore = Math.max(bestScore, score);

    const replay: ReplayRecord = {
      version: 1,
      seed,
      tickRate: Math.round(1000 / FIXED_STEP_MS),
      totalTicks: game.tick,
      inputLog: recorder.toLog(),
      result: { score, checksum: checksum(snapshot) },
    };

    runtime.submitResult(
      { runId, score, durationMs, inputMode, completed: true },
      {
        save: { schemaVersion: 1, data: { best: bestScore } },
        replay,
      },
    );

    setStatus(`游戏结束 · 得分 ${score} · 按 R 重开`);
  }

  function restartRun(): void {
    if (game === undefined || replayMode) {
      return;
    }
    game.reset(seed);
    recorder.clear();
    runSubmitted = false;
    accumulator = 0;
    lastTime = performance.now();
    runtime.startRun("normal");
    setStatus("已重新开始");
    render();
  }

  function startLoop(): void {
    if (loopStarted) {
      return;
    }
    loopStarted = true;
    accumulator = 0;
    lastTime = performance.now();
    window.requestAnimationFrame(tick);
  }

  function nextReplayFrame(): ActionFrame {
    const tick = (game?.tick ?? 0) + 1;
    const justPressed = new Set<ActionName>();
    const justReleased = new Set<ActionName>();

    while (replayIndex < replayLog.length) {
      const entry = replayLog[replayIndex];
      if (entry === undefined || entry.tick > tick) {
        break;
      }
      for (const input of entry.actions) {
        if (input.p === "down") {
          replayHeld.add(input.a);
          justPressed.add(input.a);
        } else {
          replayHeld.delete(input.a);
          justReleased.add(input.a);
        }
      }
      replayIndex += 1;
    }

    const axis = {
      x: (replayHeld.has("right") ? 1 : 0) - (replayHeld.has("left") ? 1 : 0),
      y: (replayHeld.has("down") ? 1 : 0) - (replayHeld.has("up") ? 1 : 0),
    };

    return {
      held: new Set(replayHeld),
      justPressed,
      justReleased,
      axis,
    };
  }

  function tick(now: number): void {
    const delta = Math.min(now - lastTime, 100);
    lastTime = now;

    const { steps, remainderMs } = advanceClock(accumulator, delta);
    accumulator = remainderMs;

    for (let index = 0; index < steps; index += 1) {
      if (game === undefined) {
        break;
      }

      if (replayMode) {
        if (game.isOver || replayFinished) {
          break;
        }
        const replayFrame = nextReplayFrame();
        updateInputLabel(replayFrame.held);
        game.step(replayFrame);
        if (game.isOver || game.tick >= replayTotalTicks) {
          replayFinished = true;
        }
        continue;
      }

      inputController?.poll();
      const frame = inputController?.tracker.consume() ?? EMPTY_FRAME;
      updateInputLabel(frame.held);

      if (game.isOver) {
        if (frame.justPressed.has("restart")) {
          restartRun();
        }
        break;
      }

      game.step(frame);
      recorder.record(game.tick, frame.justPressed, frame.justReleased);

      if (game.isOver) {
        finishRun();
        break;
      }
    }

    render();
    window.requestAnimationFrame(tick);
  }

  const runtime: GameRuntime = createGameRuntime({
    hostOrigin,
    capabilities: {
      gameId: config.gameId,
      version: config.version ?? "0.1.0",
      engine: "custom",
      inputModes: config.inputModes ?? ["keyboard", "gamepad", "touch"],
      players: 1,
      supportsPause: false,
      supportsSave: true,
      supportsReplay: config.supportsReplay ?? true,
      deterministic: true,
      canvas: {
        width: config.canvas.width,
        height: config.canvas.height,
        aspect: "16:9",
      },
    },
    onInit: (init) => {
      seed = init.seed;
      runId = init.runId;
      bestScore = readBest(init.save);

      replayMode = false;
      replayFinished = false;
      replayLog = [];
      replayIndex = 0;
      replayHeld = new Set();

      game = config.create(seed);
      recorder = new InputRecorder();
      runSubmitted = false;
      lastInputLabel = "";

      inputController?.stop();
      inputController = createInput({
        map: init.inputMap,
        touchRoot: touchControls,
      });
      inputController.start();

      setStatus(`已初始化 · run ${runId.slice(0, 8)} · seed ${seed}`);
      runtime.startRun(init.mode);
      startLoop();
    },
    onReplay: (replay) => {
      if (game === undefined) {
        return;
      }
      seed = replay.seed;
      replayMode = true;
      replayFinished = false;
      replayLog = replay.inputLog;
      replayIndex = 0;
      replayTotalTicks = replay.totalTicks;
      replayHeld = new Set();
      runSubmitted = true;

      game = config.create(seed);
      inputController?.stop();
      inputController = undefined;
      accumulator = 0;
      lastTime = performance.now();
      setStatus(`回放中 · ${replay.totalTicks} ticks`);
      startLoop();
      render();
    },
  });

  runtime.start();
}

/** 快照里可选的 won 标记；没有就按失败处理。 */
function readWon(snapshot: unknown): boolean {
  if (typeof snapshot !== "object" || snapshot === null) {
    return false;
  }
  return (snapshot as Record<string, unknown>).won === true;
}
