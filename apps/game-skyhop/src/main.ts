import { advanceClock, FIXED_STEP_MS, InputRecorder } from "@arcade/game-kit";
import { createGameRuntime, resolveHostOrigin } from "@arcade/game-runtime";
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

import { SkyHopGame, type SkySnapshot } from "./game";
import "./styles.css";

const statusElement = document.querySelector<HTMLParagraphElement>("#status");
const inputElement = document.querySelector<HTMLParagraphElement>("#input-state");
const touchControls = document.getElementById("touch-controls");
const canvas = document.querySelector<HTMLCanvasElement>("#game");
const context = canvas?.getContext("2d") ?? null;

const EMPTY_FRAME: ActionFrame = {
  held: new Set(),
  justPressed: new Set(),
  justReleased: new Set(),
  axis: { x: 0, y: 0 },
};

const hostOrigin = resolveHostOrigin(window.location.search, window.parent !== window);

function setStatus(text: string): void {
  if (statusElement !== null) {
    statusElement.textContent = text;
  }
}

if (hostOrigin === null) {
  setStatus(`协议 v${PROTOCOL_VERSION} · 独立模式（未嵌入主站）`);
  if (canvas !== null && context !== null) {
    context.fillStyle = "#0b0e14";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#8b98a9";
    context.font = "24px ui-monospace, monospace";
    context.textAlign = "center";
    context.fillText("嵌入主站后开始游戏", canvas.width / 2, canvas.height / 2);
    context.textAlign = "start";
  }
} else {
  setStatus(`协议 v${PROTOCOL_VERSION} · 等待主站握手`);

  let seed = 0;
  let runId = "";
  let game: SkyHopGame | undefined;
  let recorder = new InputRecorder();
  let inputController: InputController | undefined;
  let bestScore = 0;
  let runSubmitted = false;
  let loopStarted = false;
  let lastInputLabel = "";
  let accumulator = 0;
  let lastTime = 0;

  function readBest(save: { data: unknown } | null): number {
    if (save === null || typeof save.data !== "object" || save.data === null) {
      return 0;
    }
    const value = (save.data as Record<string, unknown>).best;
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  }

  function detectInputMode(): InputMode {
    return inputController?.lastSource ?? "keyboard";
  }

  function updateInputLabel(held: ReadonlySet<ActionName>): void {
    const text = [...held].sort().join(", ") || "无";
    if (text === lastInputLabel) {
      return;
    }
    lastInputLabel = text;
    if (inputElement !== null) {
      inputElement.textContent = `输入：${text}`;
    }
  }

  function render(snapshot: SkySnapshot): void {
    if (context === null || canvas === null) {
      return;
    }

    const { width, height, groundY } = snapshot;

    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#0b1a2a");
    sky.addColorStop(1, "#122b3c");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    context.fillStyle = "#4ade80";
    for (const pipe of snapshot.pipes) {
      context.fillRect(pipe.x, 0, snapshot.pipeWidth, pipe.gapY);
      context.fillRect(
        pipe.x,
        pipe.gapY + pipe.gapHeight,
        snapshot.pipeWidth,
        groundY - (pipe.gapY + pipe.gapHeight),
      );
    }

    context.fillStyle = "#3b2f16";
    context.fillRect(0, groundY, width, height - groundY);
    context.fillStyle = "#5eead4";
    context.fillRect(0, groundY, width, 4);

    context.fillStyle = "#facc15";
    context.beginPath();
    context.arc(snapshot.birdX, snapshot.birdY, snapshot.birdR, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#0b0e14";
    context.beginPath();
    context.arc(
      snapshot.birdX + 5,
      snapshot.birdY - 4,
      2.5,
      0,
      Math.PI * 2,
    );
    context.fill();

    context.fillStyle = "#e6edf3";
    context.font = "20px ui-monospace, monospace";
    context.fillText(`得分 ${snapshot.score}`, 16, 34);
    context.fillText(`最佳 ${bestScore}`, 16, 60);

    if (snapshot.status === "over") {
      context.fillStyle = "rgba(8, 11, 16, 0.72)";
      context.fillRect(0, 0, width, height);

      context.textAlign = "center";
      context.fillStyle = "#f87171";
      context.font = "bold 56px ui-monospace, monospace";
      context.fillText("GAME OVER", width / 2, height / 2);

      context.fillStyle = "#e6edf3";
      context.font = "22px ui-monospace, monospace";
      context.fillText(
        `按 R / 空格重新开始 · 得分 ${snapshot.score}`,
        width / 2,
        height / 2 + 48,
      );
      context.textAlign = "start";
    }
  }

  function finishRun(): void {
    if (game === undefined || game.tick === 0 || runSubmitted) {
      return;
    }
    runSubmitted = true;

    const snapshot = game.snapshot();
    const score = snapshot.score;
    const durationMs = Math.round(snapshot.tick * FIXED_STEP_MS);
    const inputMode = detectInputMode();
    bestScore = Math.max(bestScore, score);

    runtime.submitResult(
      { runId, score, durationMs, inputMode, completed: true },
      { save: { schemaVersion: 1, data: { best: bestScore } } },
    );

    setStatus(`游戏结束 · 得分 ${score} · 按 R 重开`);
  }

  function restartRun(): void {
    if (game === undefined) {
      return;
    }
    game.reset(seed);
    recorder.clear();
    runSubmitted = false;
    accumulator = 0;
    lastTime = performance.now();
    runtime.startRun("normal");
    setStatus("已重新开始");
    render(game.snapshot());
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

  function tick(now: number): void {
    const delta = Math.min(now - lastTime, 100);
    lastTime = now;

    const { steps, remainderMs } = advanceClock(accumulator, delta);
    accumulator = remainderMs;

    for (let index = 0; index < steps; index += 1) {
      inputController?.poll();
      const frame = inputController?.tracker.consume() ?? EMPTY_FRAME;
      updateInputLabel(frame.held);

      if (game === undefined) {
        break;
      }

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

    if (game !== undefined) {
      render(game.snapshot());
    }

    window.requestAnimationFrame(tick);
  }

  const runtime = createGameRuntime({
    hostOrigin,
    capabilities: {
      gameId: "sky-hop",
      version: "0.1.0",
      engine: "custom",
      inputModes: ["keyboard", "gamepad", "touch"],
      players: 1,
      supportsPause: false,
      supportsSave: true,
      supportsReplay: false,
      deterministic: true,
      canvas: { width: 960, height: 540, aspect: "16:9" },
    },
    onInit: (init) => {
      seed = init.seed;
      runId = init.runId;
      bestScore = readBest(init.save);

      game = new SkyHopGame(seed);
      recorder = new InputRecorder();
      runSubmitted = false;
      lastInputLabel = "";

      inputController?.stop();
      inputController = createInput({ map: init.inputMap, touchRoot: touchControls });
      inputController.start();

      setStatus(`已初始化 · run ${runId.slice(0, 8)} · seed ${seed} · 心跳中`);
      runtime.startRun(init.mode);
      startLoop();
    },
  });

  runtime.start();
}
