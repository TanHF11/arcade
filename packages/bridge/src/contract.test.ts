import { DEFAULT_INPUT_MAP } from "@arcade/input";
import { describe, expect, it } from "vitest";

import { createBridge } from "./bridge";
import type {
  Capabilities,
  GameToHostMessages,
  HostToGameMessages,
  InitPayload,
  OverPayload,
  SaveRequestPayload,
  ScorePayload,
} from "./messages";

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

function createPair() {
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

  const game = createBridge<GameToHostMessages, HostToGameMessages>({
    targetOrigin: HOST_ORIGIN,
    allowedOrigins: [HOST_ORIGIN],
    getTarget: () => hostWin.asWindow(),
    getSelf: () => gameWin.asWindow(),
    getExpectedSource: () => hostWin.asWindow(),
  });

  host.start();
  game.start();

  return { host, game, hostWin, gameWin };
}

const capabilities: Capabilities = {
  gameId: "demo",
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
  runId: "run-1",
  runToken: "token-1",
  mode: "normal",
  seed: 2024,
  player: { id: "guest", nickname: "游客", isGuest: true },
  inputMap: DEFAULT_INPUT_MAP,
  save: {
    slot: "default",
    schemaVersion: 1,
    data: { best: 300 },
    updatedAt: 1,
  },
  config: { locale: "zh-CN", reducedMotion: false, volume: 0.8 },
};

const overPayload: OverPayload = {
  runId: "run-1",
  score: 520,
  durationMs: 90_000,
  inputMode: "keyboard",
  completed: true,
};

const scorePayload: ScorePayload = {
  runId: "run-1",
  runToken: "token-1",
  score: 520,
  durationMs: 90_000,
  inputMode: "keyboard",
  seed: 2024,
};

const savePayload: SaveRequestPayload = {
  slot: "default",
  schemaVersion: 1,
  data: { best: 520 },
};

describe("bridge contract smoke", () => {
  it("runs ready → init → ack → start → heartbeat → over → score → save", async () => {
    const { host, game } = createPair();
    const hostReceived: string[] = [];
    const gameReceived: string[] = [];
    const versions = new Set<number>();

    host.on("game:ready", (caps, envelope) => {
      hostReceived.push("game:ready");
      versions.add(envelope.v);
      expect(caps.deterministic).toBe(true);
      host.send("host:init", initPayload);
    });
    host.on("game:init:ack", () => hostReceived.push("game:init:ack"));
    host.on("game:start", () => hostReceived.push("game:start"));
    host.on("game:heartbeat", () => hostReceived.push("game:heartbeat"));
    host.on("game:over", () => hostReceived.push("game:over"));
    host.on("game:score", (_payload, envelope) => {
      hostReceived.push("game:score");
      host.respond(envelope, "host:score:ok", {
        rank: 1,
        best: overPayload.score,
      });
    });
    host.on("game:save", (payload, envelope) => {
      hostReceived.push("game:save");
      host.respond(envelope, "host:save:ok", {
        slot: payload.slot,
        updatedAt: 1,
      });
    });

    game.on("host:init", (init) => {
      gameReceived.push("host:init");
      expect(init.seed).toBe(initPayload.seed);
      expect(init.save?.data).toEqual({ best: 300 });

      game.send("game:init:ack", { ok: true });
      game.send("game:start", { mode: init.mode });
      game.send("game:heartbeat", { fps: 60 });
      game.send("game:over", overPayload);
    });

    game.send("game:ready", capabilities);

    expect(hostReceived).toEqual([
      "game:ready",
      "game:init:ack",
      "game:start",
      "game:heartbeat",
      "game:over",
    ]);
    expect(gameReceived).toEqual(["host:init"]);

    const scoreResponse = await game.request("game:score", scorePayload, {
      responseTypes: ["host:score:ok"],
    });
    expect(scoreResponse.type).toBe("host:score:ok");
    expect(scoreResponse.payload).toMatchObject({ rank: 1 });

    const saveResponse = await game.request("game:save", savePayload, {
      responseTypes: ["host:save:ok"],
    });
    expect(saveResponse.type).toBe("host:save:ok");
    expect(saveResponse.payload).toMatchObject({ slot: "default" });

    expect(hostReceived.slice(-2)).toEqual(["game:score", "game:save"]);
    expect(versions).toEqual(new Set([1]));
  });

  it("drops messages from an untrusted origin", () => {
    const { game, gameWin } = createPair();
    const received: string[] = [];
    game.on("host:init", () => received.push("host:init"));

    gameWin.deliver({
      origin: "https://evil.test",
      source: new FakeWindow(),
      data: {
        v: 1,
        id: "evil-1",
        type: "host:init",
        ts: 1,
        payload: initPayload,
      },
    });

    expect(received).toEqual([]);
  });
});
