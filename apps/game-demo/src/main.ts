import {
  createBridge,
  type Capabilities,
  type GameToHostMessages,
  type HostToGameMessages,
} from "@arcade/bridge";
import { createInput, type InputController } from "@arcade/input";
import { PROTOCOL_VERSION } from "@arcade/shared";

import "./styles.css";

const statusElement = document.querySelector<HTMLParagraphElement>("#status");
const inputElement = document.querySelector<HTMLParagraphElement>("#input-state");
const toggleButton = document.querySelector<HTMLButtonElement>("#toggle-heartbeat");

const params = new URLSearchParams(window.location.search);
const hostOrigin = params.get("host");
const embedded = hostOrigin !== null && window.parent !== window;

function setStatus(text: string): void {
  if (statusElement !== null) {
    statusElement.textContent = text;
  }
}

if (!embedded) {
  setStatus(`协议 v${PROTOCOL_VERSION} · 独立模式（未嵌入主站）`);
} else if (hostOrigin !== null) {
  setStatus(`协议 v${PROTOCOL_VERSION} · 等待主站握手`);

  const bridge = createBridge<GameToHostMessages, HostToGameMessages>({
    targetOrigin: hostOrigin,
    allowedOrigins: [hostOrigin],
    getTarget: () => window.parent,
    getSelf: () => window,
    getExpectedSource: () => window.parent,
  });

  bridge.start();

  const capabilities: Capabilities = {
    gameId: "demo",
    version: "0.1.0",
    engine: "custom",
    inputModes: ["keyboard", "gamepad"],
    players: 1,
    supportsPause: false,
    supportsSave: false,
    supportsReplay: false,
    deterministic: false,
    canvas: { width: 960, height: 540, aspect: "16:9" },
  };

  // 主站的 Bridge 可能比游戏晚一步就绪，收到 host:init 前持续重发。
  const sendReady = (): void => {
    bridge.send("game:ready", capabilities);
  };
  sendReady();
  const readyRetry = window.setInterval(sendReady, 800);

  let heartbeat: number | undefined;
  let initLabel = "";
  let inputController: InputController | undefined;
  let loopStarted = false;

  function startHeartbeat(): void {
    if (heartbeat !== undefined) {
      return;
    }
    heartbeat = window.setInterval(() => bridge.send("game:heartbeat", {}), 2000);
  }

  function stopHeartbeat(): void {
    if (heartbeat === undefined) {
      return;
    }
    window.clearInterval(heartbeat);
    heartbeat = undefined;
  }

  function startInputLoop(): void {
    if (loopStarted) {
      return;
    }
    loopStarted = true;

    let lastHeld = "";
    const tick = (): void => {
      if (inputController !== undefined) {
        inputController.poll();
        const frame = inputController.tracker.consume();
        const held = [...frame.held].sort().join(", ") || "无";
        if (held !== lastHeld) {
          lastHeld = held;
          if (inputElement !== null) {
            inputElement.textContent = `输入：${held}`;
          }
        }
      }
      window.requestAnimationFrame(tick);
    };
    window.requestAnimationFrame(tick);
  }

  bridge.on("host:init", (init) => {
    window.clearInterval(readyRetry);
    initLabel = `run ${init.runId.slice(0, 8)} · seed ${init.seed}`;
    setStatus(`已初始化 · ${initLabel} · 心跳中`);
    bridge.send("game:init:ack", { ok: true });

    inputController?.stop();
    inputController = createInput({ map: init.inputMap });
    inputController.start();
    startInputLoop();

    startHeartbeat();

    if (toggleButton !== null) {
      toggleButton.hidden = false;
      toggleButton.textContent = "暂停心跳";
    }
  });

  bridge.on("host:pause", () => bridge.send("game:paused", { reason: "host" }));
  bridge.on("host:resume", () => bridge.send("game:resume", {}));

  // 调试：暂停心跳，用于验证主站看门狗会在超时后判定「无响应」。
  toggleButton?.addEventListener("click", () => {
    if (heartbeat === undefined) {
      startHeartbeat();
      setStatus(`已初始化 · ${initLabel} · 心跳中`);
      if (toggleButton !== null) {
        toggleButton.textContent = "暂停心跳";
      }
    } else {
      stopHeartbeat();
      setStatus(`心跳已暂停 · ${initLabel} · 约 10 秒后主站应判定无响应`);
      if (toggleButton !== null) {
        toggleButton.textContent = "恢复心跳";
      }
    }
  });
}
