import {
  createBridge,
  type Capabilities,
  type GameToHostMessages,
  type HostToGameMessages,
  type InitPayload,
  type OverPayload,
} from "@arcade/bridge";
import { describe, expect, it } from "vitest";

import { createGameRuntime } from "./runtime";

const HOST_ORIGIN = "https://host.test";
const GAME_ORIGIN = "https://game.test";

type MessageListener = (event: MessageEvent) => void;

class FakeWindow {
  readonly listeners = new Set<MessageListener>();
  receivingFrom: { origin: string; source: FakeWindow } | null = null;

  postMessage(message: unknown): void {
    if (this.receivingFrom !== null) {
      this.deliver({
        origin: this.receivingFrom.origin,
        source: this.receivingFrom.source,
        data: message,
      });
    }
  }

  addEventListener(type: string, listener: MessageListener): void {
    if (type === "message") {
      this.listeners.add(listener);
    }
  }

  removeEventListener(type: string, listener: MessageListener): void {
    if (type === "message") {
      this.listeners.delete(listener);
    }
  }

  deliver(event: { origin: string; source: unknown; data: unknown }): void {
    for (const listener of this.listeners) {
      listener(event as unknown as MessageEvent);
    }
  }

  asWindow(): Window {
    return this as unknown as Window;
  }
}

const capabilities: Capabilities = {
  gameId: "paddle",
  version: "0.1.0",
  engine: "custom",
  inputModes: ["keyboard", "gamepad"],
  players: 1,
  supportsPause: true,
  supportsSave: true,
  supportsReplay: false,
  deterministic: true,
  canvas: { width: 960, height: 540, aspect: "16:9" },
};

const initPayload: InitPayload = {
  runId: "run-9",
  runToken: "token-9",
  mode: "normal",
  seed: 99,
  player: { id: "guest", nickname: "游客", isGuest: true },
  inputMap: { deadzone: 0.25, actions: {} },
  save: null,
  config: { locale: "zh-CN", reducedMotion: false, volume: 0.8 },
};

const overPayload: OverPayload = {
  runId: "run-9",
  score: 300,
  durationMs: 45_000,
  inputMode: "keyboard",
  completed: true,
};

describe("createGameRuntime", () => {
  it("handshakes, starts the run and reports results", () => {
    const hostWin = new FakeWindow();
    const gameWin = new FakeWindow();
    hostWin.receivingFrom = { origin: GAME_ORIGIN, source: gameWin };
    gameWin.receivingFrom = { origin: HOST_ORIGIN, source: hostWin };

    const host = createBridge<HostToGameMessages, GameToHostMessages>({
      targetOrigin: GAME_ORIGIN,
      allowedOrigins: [GAME_ORIGIN],
      getTarget: () => gameWin.asWindow(),
      getSelf: () => hostWin.asWindow(),
      getExpectedSource: () => gameWin.asWindow(),
    });
    host.start();

    const hostReceived: string[] = [];
    host.on("game:ready", () => {
      hostReceived.push("game:ready");
      host.send("host:init", initPayload);
    });
    host.on("game:init:ack", () => hostReceived.push("game:init:ack"));
    host.on("game:start", () => hostReceived.push("game:start"));
    host.on("game:over", () => hostReceived.push("game:over"));
    host.on("game:score", () => hostReceived.push("game:score"));
    host.on("game:save", () => hostReceived.push("game:save"));

    const initializations: InitPayload[] = [];
    let paused = false;

    const runtime = createGameRuntime({
      hostOrigin: HOST_ORIGIN,
      capabilities,
      heartbeatMs: 60_000,
      onInit: (init) => {
        initializations.push(init);
        runtime.startRun("normal");
      },
      onPause: () => {
        paused = true;
      },
      getTarget: () => hostWin.asWindow(),
      getSelf: () => gameWin.asWindow(),
      getExpectedSource: () => hostWin.asWindow(),
    });

    runtime.start();

    expect(initializations).toHaveLength(1);
    expect(initializations[0]?.seed).toBe(99);
    expect(runtime.isInitialized).toBe(true);
    expect(runtime.init?.runId).toBe("run-9");
    expect(hostReceived).toEqual(["game:ready", "game:init:ack", "game:start"]);

    runtime.submitResult(overPayload, {
      save: { schemaVersion: 1, data: { best: 300 } },
    });

    expect(hostReceived.slice(-3)).toEqual([
      "game:over",
      "game:score",
      "game:save",
    ]);

    host.send("host:pause", {});
    expect(paused).toBe(true);

    runtime.stop();
    host.stop();
  });

  it("ignores a second init", () => {
    const hostWin = new FakeWindow();
    const gameWin = new FakeWindow();
    hostWin.receivingFrom = { origin: GAME_ORIGIN, source: gameWin };
    gameWin.receivingFrom = { origin: HOST_ORIGIN, source: hostWin };

    const host = createBridge<HostToGameMessages, GameToHostMessages>({
      targetOrigin: GAME_ORIGIN,
      allowedOrigins: [GAME_ORIGIN],
      getTarget: () => gameWin.asWindow(),
      getSelf: () => hostWin.asWindow(),
      getExpectedSource: () => gameWin.asWindow(),
    });
    host.start();

    let initCount = 0;
    host.on("game:ready", () => host.send("host:init", initPayload));

    const runtime = createGameRuntime({
      hostOrigin: HOST_ORIGIN,
      capabilities,
      heartbeatMs: 60_000,
      onInit: () => {
        initCount += 1;
      },
      getTarget: () => hostWin.asWindow(),
      getSelf: () => gameWin.asWindow(),
      getExpectedSource: () => hostWin.asWindow(),
    });

    runtime.start();
    host.send("host:init", initPayload);

    expect(initCount).toBe(1);

    runtime.stop();
    host.stop();
  });
});
