import { describe, expect, it } from "vitest";

import {
  checkWatchdog,
  createWatchdog,
  failWatchdog,
  markHeartbeat,
  markReady,
} from "./watchdog";

const CONFIG = { loadTimeoutMs: 10_000, heartbeatTimeoutMs: 10_000 };

describe("watchdog", () => {
  it("starts in loading", () => {
    const state = createWatchdog(0);
    expect(state.status).toBe("loading");
    expect(state.error).toBeNull();
  });

  it("errors when loading exceeds the timeout", () => {
    const state = createWatchdog(0);
    expect(checkWatchdog(state, 9_999, CONFIG).status).toBe("loading");

    const timedOut = checkWatchdog(state, 10_001, CONFIG);
    expect(timedOut.status).toBe("error");
    expect(timedOut.error).toBe("游戏加载超时");
  });

  it("moves to ready on ready", () => {
    const state = markReady(createWatchdog(0), 500);
    expect(state.status).toBe("ready");
    expect(state.readyAt).toBe(500);
    expect(state.lastHeartbeatAt).toBe(500);
  });

  it("stalls when heartbeats stop", () => {
    let state = markReady(createWatchdog(0), 500);
    state = checkWatchdog(state, 10_400, CONFIG);
    expect(state.status).toBe("ready");

    state = checkWatchdog(state, 10_600, CONFIG);
    expect(state.status).toBe("stalled");
    expect(state.error).toBe("游戏无响应");
  });

  it("recovers from stalled on a heartbeat", () => {
    let state = markReady(createWatchdog(0), 500);
    state = checkWatchdog(state, 20_000, CONFIG);
    expect(state.status).toBe("stalled");

    state = markHeartbeat(state, 20_100);
    expect(state.status).toBe("ready");
    expect(state.error).toBeNull();
  });

  it("treats error as terminal", () => {
    const failed = failWatchdog(createWatchdog(0), "boom");
    expect(failed.status).toBe("error");

    expect(markReady(failed, 100).status).toBe("error");
    expect(markHeartbeat(failed, 100).status).toBe("error");
  });

  it("keeps a reference when nothing changes", () => {
    const state = createWatchdog(0);
    expect(checkWatchdog(state, 1_000, CONFIG)).toBe(state);
  });
});
