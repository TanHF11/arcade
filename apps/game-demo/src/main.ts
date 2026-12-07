import {
  createBridge,
  type Capabilities,
  type GameToHostMessages,
  type HostToGameMessages,
} from "@arcade/bridge";
import { PROTOCOL_VERSION } from "@arcade/shared";

import "./styles.css";

const statusElement = document.querySelector<HTMLParagraphElement>("#status");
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

  bridge.on("host:init", (init) => {
    window.clearInterval(readyRetry);
    setStatus(
      `已初始化 · run ${init.runId.slice(0, 8)} · seed ${init.seed} · 心跳中`,
    );
    bridge.send("game:init:ack", { ok: true });

    if (heartbeat === undefined) {
      heartbeat = window.setInterval(() => bridge.send("game:heartbeat", {}), 2000);
    }
  });

  bridge.on("host:pause", () => bridge.send("game:paused", { reason: "host" }));
  bridge.on("host:resume", () => bridge.send("game:resume", {}));
}
