import { DEFAULT_INPUT_MAP } from "@arcade/input";
import { describe, expect, it } from "vitest";

import { createBridge } from "./bridge";
import { createEnvelope } from "./envelope";
import type {
  Capabilities,
  GameToHostMessages,
  HostToGameMessages,
  InitPayload,
} from "./messages";

const HOST_ORIGIN = "https://host.test";
const GAME_ORIGIN = "https://game.test";

type MessageListener = (event: MessageEvent) => void;

class FakeWindow {
  readonly listeners = new Set<MessageListener>();
  readonly sent: Array<{ message: unknown; targetOrigin: string }> = [];
  receivingFrom: { origin: string; source: FakeWindow } | null = null;

  constructor(readonly origin: string) {}

  postMessage(message: unknown, targetOrigin: string): void {
    this.sent.push({ message, targetOrigin });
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

interface PairOptions {
  hostOnError?: (error: Error) => void;
  gameOnError?: (error: Error) => void;
}

function createPair(options: PairOptions = {}) {
  const hostWin = new FakeWindow(HOST_ORIGIN);
  const gameWin = new FakeWindow(GAME_ORIGIN);

  hostWin.receivingFrom = { origin: GAME_ORIGIN, source: gameWin };
  gameWin.receivingFrom = { origin: HOST_ORIGIN, source: hostWin };

  const host = createBridge<HostToGameMessages, GameToHostMessages>({
    targetOrigin: GAME_ORIGIN,
    allowedOrigins: [GAME_ORIGIN],
    getTarget: () => gameWin.asWindow(),
    getSelf: () => hostWin.asWindow(),
    getExpectedSource: () => gameWin.asWindow(),
    onError: options.hostOnError,
  });

  const game = createBridge<GameToHostMessages, HostToGameMessages>({
    targetOrigin: HOST_ORIGIN,
    allowedOrigins: [HOST_ORIGIN],
    getTarget: () => hostWin.asWindow(),
    getSelf: () => gameWin.asWindow(),
    getExpectedSource: () => hostWin.asWindow(),
    onError: options.gameOnError,
  });

  host.start();
  game.start();

  return { host, game, hostWin, gameWin };
}

const initPayload: InitPayload = {
  runId: "run-1",
  runToken: "token-1",
  mode: "normal",
  seed: 7,
  player: { id: "u1", nickname: "tan", isGuest: true },
  inputMap: DEFAULT_INPUT_MAP,
  save: null,
  config: { locale: "zh-CN", reducedMotion: false, volume: 0.8 },
};

const capabilities: Capabilities = {
  gameId: "demo",
  version: "1.0.0",
  engine: "custom",
  inputModes: ["keyboard", "gamepad"],
  players: 1,
  supportsPause: true,
  supportsSave: true,
  supportsReplay: true,
  deterministic: true,
  canvas: { width: 960, height: 540, aspect: "16:9" },
};

describe("Bridge", () => {
  it("delivers messages to the other side", () => {
    const { host, game } = createPair();
    const seen: InitPayload[] = [];

    game.on("host:init", (payload) => seen.push(payload));
    host.send("host:init", initPayload);

    expect(seen).toHaveLength(1);
    expect(seen[0]?.seed).toBe(7);
  });

  it("delivers messages in the reverse direction", () => {
    const { host, game } = createPair();
    const seen: Capabilities[] = [];

    host.on("game:ready", (payload) => seen.push(payload));
    game.send("game:ready", capabilities);

    expect(seen).toHaveLength(1);
    expect(seen[0]?.gameId).toBe("demo");
  });

  it("ignores messages from an untrusted origin", () => {
    const { game, gameWin, hostWin } = createPair();
    const seen: InitPayload[] = [];
    game.on("host:init", (payload) => seen.push(payload));

    gameWin.deliver({
      origin: "https://evil.test",
      source: hostWin,
      data: createEnvelope("host:init", initPayload),
    });

    expect(seen).toHaveLength(0);
  });

  it("ignores messages from an untrusted source", () => {
    const { game, gameWin } = createPair();
    const seen: InitPayload[] = [];
    game.on("host:init", (payload) => seen.push(payload));

    gameWin.deliver({
      origin: HOST_ORIGIN,
      source: new FakeWindow(HOST_ORIGIN),
      data: createEnvelope("host:init", initPayload),
    });

    expect(seen).toHaveLength(0);
  });

  it("reports malformed payloads instead of throwing", () => {
    const errors: Error[] = [];
    const { gameWin, hostWin } = createPair({
      gameOnError: (error) => errors.push(error),
    });

    expect(() =>
      gameWin.deliver({ origin: HOST_ORIGIN, source: hostWin, data: { nope: true } }),
    ).not.toThrow();
    expect(errors).toHaveLength(1);
  });

  it("pairs a response with its request", async () => {
    const { host, game } = createPair();

    game.on("host:init", (_payload, envelope) => {
      game.respond(envelope, "game:init:ack", { ok: true });
    });

    const response = await host.request("host:init", initPayload, {
      responseTypes: ["game:init:ack"],
    });

    expect(response.type).toBe("game:init:ack");
    expect(response.payload).toEqual({ ok: true });
  });

  it("times out when no response arrives", async () => {
    const { host } = createPair();

    await expect(
      host.request("host:init", initPayload, { timeoutMs: 10 }),
    ).rejects.toThrow(/timed out/);
  });

  it("ignores responses outside the allowed list", async () => {
    const { host, game } = createPair();

    game.on("host:init", (_payload, envelope) => {
      game.respond(envelope, "game:init:ack", { ok: true });
    });

    await expect(
      host.request("host:init", initPayload, {
        responseTypes: ["game:ready"],
        timeoutMs: 10,
      }),
    ).rejects.toThrow(/timed out/);
  });

  it("stops delivering after stop()", () => {
    const { host, game } = createPair();
    const seen: InitPayload[] = [];
    game.on("host:init", (payload) => seen.push(payload));

    host.send("host:init", initPayload);
    game.stop();
    host.send("host:init", initPayload);

    expect(seen).toHaveLength(1);
  });

  it("supports unsubscribing a handler", () => {
    const { host, game } = createPair();
    const seen: InitPayload[] = [];
    const off = game.on("host:init", (payload) => seen.push(payload));

    host.send("host:init", initPayload);
    off();
    host.send("host:init", initPayload);

    expect(seen).toHaveLength(1);
  });

  it("reports handler errors without breaking the bridge", () => {
    const errors: Error[] = [];
    const { host, game } = createPair({ hostOnError: (error) => errors.push(error) });

    host.on("game:ready", () => {
      throw new Error("boom");
    });
    game.send("game:ready", capabilities);

    expect(errors).toHaveLength(1);
  });

  it("throws when the target window is unavailable", () => {
    const win = new FakeWindow(HOST_ORIGIN);
    const bridge = createBridge<HostToGameMessages, GameToHostMessages>({
      targetOrigin: GAME_ORIGIN,
      allowedOrigins: [GAME_ORIGIN],
      getTarget: () => null,
      getSelf: () => win.asWindow(),
    });

    expect(() => bridge.send("host:pause", {})).toThrow(/not available/);
  });
});
