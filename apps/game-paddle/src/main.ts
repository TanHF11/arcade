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

import { PaddleGame, type PaddleSnapshot } from "./game";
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
    context.fillText("嵌入主站后开始比赛", canvas.width / 2, canvas.height / 2);
    context.textAlign = "start";
  }
} else {
  setStatus(`协议 v${PROTOCOL_VERSION} · 等待主站握手`);

  let seed = 0;
  let runId = "";
  let game: PaddleGame | undefined;
  let recorder = new InputRecorder();
  let inputController: InputController | undefined;
  let bestScore = 0;
  let runSubmitted = false;
  let loopStarted = false;
  let lastInputLabel = "";
  let paused = false;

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

  function render(snapshot: PaddleSnapshot): void {
    if (context === null || canvas === null) {
      return;
    }

    const { width, height } = snapshot;

    context.fillStyle = "#0b0e14";
    context.fillRect(0, 0, width, height);

    context.strokeStyle = "rgba(94, 234, 212, 0.18)";
    context.lineWidth = 2;
    context.setLineDash([10, 12]);
    context.beginPath();
    context.moveTo(width / 2, 0);
    context.lineTo(width / 2, height);
    context.stroke();
    context.setLineDash([]);

    context.fillStyle = "#5eead4";
    context.fillRect(snapshot.player.x, snapshot.player.y, snapshot.player.w, snapshot.player.h);

    context.fillStyle = "#f87171";
    context.fillRect(snapshot.ai.x, snapshot.ai.y, snapshot.ai.w, snapshot.ai.h);

    context.fillStyle = "#e6edf3";
    context.beginPath();
    context.arc(snapshot.ball.x, snapshot.ball.y, snapshot.ball.r, 0, Math.PI * 2);
    context.fill();

    context.textAlign = "center";
    context.fillStyle = "#e6edf3";
    context.font = "bold 40px ui-monospace, monospace";
    context.fillText(`${snapshot.playerPoints} : ${snapshot.aiPoints}`, width / 2, 60);

    context.fillStyle = "#8b98a9";
    context.font = "16px ui-monospace, monospace";
    context.fillText(`得分 ${snapshot.score} · 最佳 ${bestScore}`, width / 2, 92);

    if (snapshot.status !== "running") {
      context.fillStyle = "rgba(8, 11, 16, 0.72)";
      context.fillRect(0, 0, width, height);

      context.fillStyle = snapshot.status === "won" ? "#5eead4" : "#f87171";
      context.font = "bold 56px ui-monospace, monospace";
      context.fillText(
        snapshot.status === "won" ? "YOU WIN" : "GAME OVER",
        width / 2,
        height / 2,
      );

      context.fillStyle = "#e6edf3";
      context.font = "22px ui-monospace, monospace";
      context.fillText(
        `按 R 重新开始 · 得分 ${snapshot.score}`,
        width / 2,
        height / 2 + 48,
      );
    }

    context.textAlign = "start";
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

    setStatus(
      `比赛结束 · ${snapshot.status === "won" ? "胜利" : "失败"} · 得分 ${score} · 按 R 重开`,
    );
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

    if (!paused) {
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
    }

    if (game !== undefined) {
      render(game.snapshot());
    }

    window.requestAnimationFrame(tick);
  }

  const runtime = createGameRuntime({
    hostOrigin,
    capabilities: {
      gameId: "paddle-duel",
      version: "0.1.0",
      engine: "custom",
      inputModes: ["keyboard", "gamepad", "touch"],
      players: 1,
      supportsPause: true,
      supportsSave: true,
      supportsReplay: false,
      deterministic: true,
      canvas: { width: 960, height: 540, aspect: "16:9" },
    },
    onInit: (init) => {
      seed = init.seed;
      runId = init.runId;
      bestScore = readBest(init.save);
      paused = false;

      game = new PaddleGame({ seed });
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
