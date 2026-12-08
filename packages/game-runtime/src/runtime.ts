import {
  createBridge,
  type Capabilities,
  type ErrorPayload,
  type GameToHostMessages,
  type HostToGameMessages,
  type InitPayload,
  type OverPayload,
  type ReplayRecord,
  type SaveRequestPayload,
  type ScorePayload,
} from "@arcade/bridge";

export interface SubmitOptions {
  /** 附带写入的存档（可选）。 */
  save?: { slot?: string; schemaVersion: number; data: unknown };
  /** 附带上传的确定性回放（可选）。 */
  replay?: ReplayRecord;
}

export interface GameRuntimeOptions {
  hostOrigin: string;
  capabilities: Capabilities;
  onInit: (init: InitPayload) => void;
  onPause?: () => void;
  onResume?: () => void;
  onReplay?: (replay: ReplayRecord) => void;
  onError?: (error: Error) => void;
  heartbeatMs?: number;
  readyRetryMs?: number;
  getTarget?: () => Window | null;
  getSelf?: () => Window;
  getExpectedSource?: () => Window | null;
}

export interface GameRuntime {
  /** 开始监听并发送 `game:ready`（未收到 init 前会重试）。 */
  start(): void;
  stop(): void;
  /** 玩家真正开始一局时调用。 */
  startRun(mode?: "normal" | "daily"): void;
  /** 结束一局：上报 over / score，并可选写存档。 */
  submitResult(over: OverPayload, options?: SubmitOptions): void;
  reportError(payload: ErrorPayload): void;
  /** 调试用：暂停/恢复心跳。 */
  pauseHeartbeat(): void;
  resumeHeartbeat(): void;
  readonly init: InitPayload | null;
  readonly isInitialized: boolean;
}

/**
 * 游戏侧运行时：封装握手、心跳、暂停/恢复与结果上报。
 * 游戏只需实现玩法、渲染与输入，不再重复协议样板代码。
 */
export function createGameRuntime(options: GameRuntimeOptions): GameRuntime {
  const bridge = createBridge<GameToHostMessages, HostToGameMessages>({
    targetOrigin: options.hostOrigin,
    allowedOrigins: [options.hostOrigin],
    getTarget: options.getTarget ?? (() => window.parent),
    getSelf: options.getSelf ?? (() => window),
    getExpectedSource: options.getExpectedSource ?? (() => window.parent),
    onError: options.onError,
  });

  let init: InitPayload | null = null;
  let started = false;
  let readyRetry: ReturnType<typeof setInterval> | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  const sendReady = (): void => {
    bridge.send("game:ready", options.capabilities);
  };

  const startHeartbeat = (): void => {
    if (heartbeat !== undefined || init === null) {
      return;
    }
    heartbeat = setInterval(() => {
      bridge.send("game:heartbeat", {});
    }, options.heartbeatMs ?? 2000);
  };

  const stopHeartbeat = (): void => {
    if (heartbeat !== undefined) {
      clearInterval(heartbeat);
      heartbeat = undefined;
    }
  };

  bridge.on("host:init", (payload) => {
    if (init !== null) {
      return;
    }

    init = payload;
    if (readyRetry !== undefined) {
      clearInterval(readyRetry);
      readyRetry = undefined;
    }

    bridge.send("game:init:ack", { ok: true });
    startHeartbeat();
    options.onInit(payload);
  });

  bridge.on("host:pause", () => {
    bridge.send("game:paused", { reason: "host" });
    options.onPause?.();
  });

  bridge.on("host:resume", () => {
    bridge.send("game:resume", {});
    options.onResume?.();
  });

  bridge.on("host:replayPlay", (payload) => {
    options.onReplay?.(payload.replay);
  });

  return {
    start(): void {
      if (started) {
        return;
      }
      started = true;
      bridge.start();
      sendReady();
      readyRetry = setInterval(sendReady, options.readyRetryMs ?? 800);
    },

    stop(): void {
      started = false;
      if (readyRetry !== undefined) {
        clearInterval(readyRetry);
        readyRetry = undefined;
      }
      stopHeartbeat();
      bridge.stop();
    },

    startRun(mode = "normal"): void {
      bridge.send("game:start", { mode });
    },

    submitResult(over: OverPayload, submitOptions: SubmitOptions = {}): void {
      if (init === null) {
        return;
      }

      if (submitOptions.replay !== undefined) {
        bridge.send("game:replay", {
          replay: submitOptions.replay,
          runId: over.runId,
          runToken: init.runToken,
        });
      }

      bridge.send("game:over", over);

      const score: ScorePayload = {
        runId: over.runId,
        runToken: init.runToken,
        score: over.score,
        durationMs: over.durationMs,
        inputMode: over.inputMode,
        seed: init.seed,
      };
      bridge.send("game:score", score);

      if (submitOptions.save !== undefined) {
        const save: SaveRequestPayload = {
          slot: submitOptions.save.slot ?? "default",
          schemaVersion: submitOptions.save.schemaVersion,
          data: submitOptions.save.data,
        };
        bridge.send("game:save", save);
      }
    },

    reportError(payload: ErrorPayload): void {
      bridge.send("game:error", payload);
    },

    pauseHeartbeat(): void {
      stopHeartbeat();
    },

    resumeHeartbeat(): void {
      startHeartbeat();
    },

    get init(): InitPayload | null {
      return init;
    },

    get isInitialized(): boolean {
      return init !== null;
    },
  };
}
