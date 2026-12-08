import {
  createBridge,
  type Capabilities,
  type GameToHostMessages,
  type HostToGameMessages,
  type InitPayload,
  type OverPayload,
} from "@arcade/bridge";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  checkWatchdog,
  createWatchdog,
  failWatchdog,
  markHeartbeat,
  markReady,
  type FrameStatus,
  type WatchdogConfig,
  type WatchdogState,
} from "../lib/watchdog";
import { analytics } from "../lib/analytics";
import { fetchCloudSave, putCloudSave } from "../lib/cloudSave";
import { getDeviceId } from "../lib/device";
import { buildInputMap, fetchInputSettings } from "../lib/inputSettings";
import { createRun, submitScore, type RunTicket } from "../lib/leaderboard";
import { uploadReplay } from "../lib/replay";
import {
  enterFullscreenWithOrientation,
  exitFullscreenAndUnlock,
  type GameOrientation,
} from "../lib/orientation";
import { createSaveStore } from "../lib/saveStore";

export interface GameFrameProps {
  /** 游戏唯一标识，用于存档命名空间。 */
  gameId: string;
  /** 游戏入口地址（同源或独立子域）。 */
  src: string;
  title: string;
  /** 游戏画面方向，全屏时尝试锁定。 */
  orientation?: GameOrientation;
  /** 普通局、每日挑战或创作者种子关卡。 */
  mode?: "normal" | "daily" | "custom";
  /** custom 模式下的固定种子。 */
  customSeed?: number;
  loadTimeoutMs?: number;
  heartbeatTimeoutMs?: number;
  onReady?: (capabilities: Capabilities) => void;
  onOver?: (result: OverPayload) => void;
  onScore?: (rank: number | null) => void;
  onExit?: () => void;
}

const STATUS_LABEL: Record<FrameStatus, string> = {
  loading: "加载中",
  ready: "运行中",
  stalled: "无响应",
  error: "加载失败",
};

/**
 * 游戏容器：负责 iframe 沙箱、握手、聚焦、全屏与看门狗。
 *
 * 沙箱说明：保留 `allow-same-origin` 才能让模块脚本与指针锁正常工作。
 * - 独立 origin 部署：游戏保持自己的 origin，隔离成立。
 * - 同源部署（当前 `build:site` 的第一方 demo）：仅适用于受信任的第一方游戏；
 *   接入第三方 / UGC 游戏前，必须迁到独立 origin 并移除 `allow-same-origin`。
 */
export function GameFrame({
  gameId,
  src,
  title,
  orientation = "landscape",
  mode = "normal",
  customSeed,
  loadTimeoutMs = 10_000,
  heartbeatTimeoutMs = 10_000,
  onReady,
  onOver,
  onScore,
  onExit,
}: GameFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [state, setState] = useState<WatchdogState>(() => createWatchdog(Date.now()));
  const [progress, setProgress] = useState<number | null>(null);
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [messageCount, setMessageCount] = useState(0);
  const [slow, setSlow] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const callbacks = useRef({ onReady, onOver, onScore, onExit });
  useEffect(() => {
    callbacks.current = { onReady, onOver, onScore, onExit };
  }, [onReady, onOver, onScore, onExit]);

  const activeRunId = useRef<string | null>(null);
  const cloudSaveUpdatedAt = useRef<number | null>(null);

  const config: WatchdogConfig = useMemo(
    () => ({ loadTimeoutMs, heartbeatTimeoutMs }),
    [loadTimeoutMs, heartbeatTimeoutMs],
  );

  const saveStore = useMemo(() => createSaveStore(), []);

  const gameUrl = useMemo(() => {
    const url = new URL(src, window.location.href);
    url.searchParams.set("host", window.location.origin);
    return url.toString();
  }, [src]);

  const gameOrigin = useMemo(() => new URL(gameUrl).origin, [gameUrl]);
  const sameOrigin = useMemo(
    () => gameOrigin === window.location.origin,
    [gameOrigin],
  );

  const retry = useCallback(() => {
    setState(createWatchdog(Date.now()));
    setProgress(null);
    setLastScore(null);
    setIframeLoaded(false);
    setMessageCount(0);
    setSlow(false);
    activeRunId.current = null;
    cloudSaveUpdatedAt.current = null;
    setReloadKey((key) => key + 1);
  }, []);

  const focusGame = useCallback(() => {
    iframeRef.current?.contentWindow?.focus();
  }, []);

  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current;
    if (container === null) {
      return;
    }

    if (document.fullscreenElement !== null) {
      void exitFullscreenAndUnlock().finally(focusGame);
    } else {
      void enterFullscreenWithOrientation(orientation, container).finally(focusGame);
    }
  }, [focusGame, orientation]);

  // 在 iframe 开始加载前启动 Bridge，避免错过 game:ready。
  useLayoutEffect(() => {
    const bridge = createBridge<HostToGameMessages, GameToHostMessages>({
      // 同源第一方游戏：sandbox 在少数浏览器可能让文档变为不透明源，
      // 此时 origin 为 "null" 且只接受 targetOrigin "*"；来源仍由 source 校验。
      targetOrigin: sameOrigin ? "*" : gameOrigin,
      allowedOrigins: sameOrigin ? [gameOrigin, "null"] : [gameOrigin],
      getTarget: () => iframeRef.current?.contentWindow ?? null,
      getSelf: () => window,
      getExpectedSource: () => iframeRef.current?.contentWindow ?? null,
      onError: (error) => setState((prev) => failWatchdog(prev, error.message)),
      onMessage: () => setMessageCount((count) => count + 1),
    });

    let handshaken = false;
    bridge.start();

    const unsubscribe = [
      bridge.on("game:ready", async (capabilities) => {
        if (handshaken) {
          return;
        }
        handshaken = true;
        setState((prev) => markReady(prev, Date.now()));
        analytics.track("game_ready", {
          gameId,
          deterministic: capabilities.deterministic,
        });
        callbacks.current.onReady?.(capabilities);

        const fallbackSeed = Math.floor(Math.random() * 0xffffffff);
        let ticket: RunTicket | null = null;
        try {
          ticket = await createRun(gameId, mode, customSeed);
        } catch {
          ticket = null;
        }
        activeRunId.current = ticket?.runId ?? null;

        const localSave = saveStore.load(gameId, "default");
        let initialSave = localSave;
        const cloudSave = await fetchCloudSave(gameId, "default");
        if (cloudSave !== null) {
          initialSave = {
            slot: cloudSave.slot,
            schemaVersion: cloudSave.schemaVersion,
            data: cloudSave.data,
            updatedAt: cloudSave.updatedAt,
          };
          cloudSaveUpdatedAt.current = cloudSave.updatedAt;
        } else {
          cloudSaveUpdatedAt.current = null;
        }

        const inputSettings = await fetchInputSettings();

        const payload: InitPayload = {
          runId: ticket?.runId ?? crypto.randomUUID(),
          runToken: ticket?.runToken ?? "dev-token",
          mode: mode === "daily" ? "daily" : "normal",
          seed: ticket?.seed ?? fallbackSeed,
          player: { id: "guest", nickname: "游客", isGuest: true },
          inputMap: buildInputMap(inputSettings),
          save: initialSave,
          config: {
            locale: navigator.language,
            reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
            volume: 0.8,
          },
        };

        try {
          bridge.send("host:init", payload);
        } catch (error) {
          setState((prev) =>
            failWatchdog(
              prev,
              error instanceof Error ? error.message : "初始化失败",
            ),
          );
        }
      }),
      bridge.on("game:init:ack", () => setProgress(1)),
      bridge.on("game:start", () => {
        setLastScore(null);
        analytics.track("game_start", { gameId });
      }),
      bridge.on("game:over", (payload) => {
        setLastScore(payload.score);
        analytics.track("game_over", {
          gameId,
          score: payload.score,
          durationMs: payload.durationMs,
          inputMode: payload.inputMode,
        });
        callbacks.current.onOver?.(payload);
      }),
      bridge.on("game:replay", (payload) => {
        if (payload.runId !== undefined && payload.runToken !== undefined) {
          void uploadReplay(payload.runId, payload.runToken, payload.replay);
        }
      }),
      bridge.on("game:score", (payload, envelope) => {
        void (async () => {
          analytics.track("score_submit", {
            gameId,
            score: payload.score,
            inputMode: payload.inputMode,
          });

          if (activeRunId.current !== null && activeRunId.current !== payload.runId) {
            bridge.respond(envelope, "host:score:rejected", {
              reason: "RUN_MISMATCH",
            });
            return;
          }

          const result = await submitScore({
            runId: payload.runId,
            runToken: payload.runToken,
            score: payload.score,
            durationMs: payload.durationMs,
            inputMode: payload.inputMode,
          });

          callbacks.current.onScore?.(
            result !== null && result.ok ? result.rank : null,
          );

          if (result === null) {
            bridge.respond(envelope, "host:score:ok", {});
          } else if (result.ok) {
            bridge.respond(envelope, "host:score:ok", { rank: result.rank });
          } else {
            bridge.respond(envelope, "host:score:rejected", {
              reason: result.reason,
            });
          }
        })().catch(() => undefined);
      }),
      bridge.on("game:save", (payload, envelope) => {
        void (async () => {
          const local = saveStore.save(
            gameId,
            payload.slot,
            payload.schemaVersion,
            payload.data,
          );

          let cloud = await putCloudSave(gameId, {
            slot: payload.slot,
            schemaVersion: payload.schemaVersion,
            data: payload.data,
            expectedUpdatedAt: cloudSaveUpdatedAt.current,
            deviceId: getDeviceId(),
          });

          // 冲突：以最新写入为准，服务端会保留上一版备份。
          if (
            cloud !== null &&
            !cloud.ok &&
            cloud.reason === "CONFLICT" &&
            cloud.current !== null
          ) {
            analytics.track("save_conflict", {
              gameId,
              slot: payload.slot,
            });
            cloud = await putCloudSave(gameId, {
              slot: payload.slot,
              schemaVersion: payload.schemaVersion,
              data: payload.data,
              expectedUpdatedAt: cloud.current.updatedAt,
              deviceId: getDeviceId(),
            });
          }

          if (cloud !== null) {
            analytics.track("game_save", {
              gameId,
              slot: payload.slot,
              ok: cloud.ok,
              target: "cloud",
            });

            if (cloud.ok) {
              cloudSaveUpdatedAt.current = cloud.save.updatedAt;
              bridge.respond(envelope, "host:save:ok", {
                slot: cloud.save.slot,
                updatedAt: cloud.save.updatedAt,
              });
            } else {
              bridge.respond(envelope, "host:save:error", {
                code: cloud.reason,
                message: "云存档写入失败",
              });
            }
            return;
          }

          analytics.track("game_save", {
            gameId,
            slot: payload.slot,
            ok: local.ok,
            target: "local",
          });

          if (local.ok) {
            bridge.respond(envelope, "host:save:ok", {
              slot: local.save.slot,
              updatedAt: local.save.updatedAt,
            });
          } else {
            bridge.respond(envelope, "host:save:error", {
              code: local.error,
              message: "存档写入失败",
            });
          }
        })().catch(() => undefined);
      }),
      bridge.on("game:heartbeat", () =>
        setState((prev) => markHeartbeat(prev, Date.now())),
      ),
      bridge.on("game:progress", (payload) => setProgress(payload.percent)),
      bridge.on("game:error", (payload) => {
        analytics.track("game_error", { gameId, code: payload.code });
        setState((prev) => failWatchdog(prev, `${payload.code}: ${payload.message}`));
      }),
      bridge.on("game:exit", () => {
        analytics.track("game_exit", { gameId });
        callbacks.current.onExit?.();
      }),
    ];

    return () => {
      for (const off of unsubscribe) {
        off();
      }
      bridge.stop();
    };
  }, [gameId, gameOrigin, sameOrigin, reloadKey, mode]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setState((prev) => checkWatchdog(prev, Date.now(), config));
    }, 500);

    return () => window.clearInterval(timer);
  }, [config]);

  useEffect(() => {
    if (state.status !== "loading") {
      setSlow(false);
      return;
    }

    const timer = window.setTimeout(() => setSlow(true), 4000);
    return () => window.clearTimeout(timer);
  }, [state.status, reloadKey]);

  useEffect(() => {
    const onChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
      // 全屏切换（包括按 Esc 退出）后，焦点可能落在按钮或文档上，重新聚焦游戏。
      window.requestAnimationFrame(() => {
        iframeRef.current?.contentWindow?.focus();
      });
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const showOverlay = state.status !== "ready";

  return (
    <div
      ref={containerRef}
      className={`game-frame game-frame--${state.status} game-frame--${orientation}`}
      data-status={state.status}
    >
      <header className="game-frame__bar">
        <span className="game-frame__title">{title}</span>
        <span className="game-frame__status">
          <span className="game-frame__dot" aria-hidden="true" />
          {STATUS_LABEL[state.status]}
        </span>
        {lastScore !== null && (
          <span className="game-frame__score">本局 {lastScore}</span>
        )}
        <div className="game-frame__actions">
          <button type="button" onClick={toggleFullscreen}>
            {isFullscreen ? "退出全屏" : "全屏"}
          </button>
          <button type="button" onClick={onExit}>
            退出
          </button>
        </div>
      </header>

      {orientation === "landscape" && (
        <p className="game-frame__rotate">建议横屏游玩 · 点「全屏」自动锁定方向</p>
      )}

      <div className="game-frame__stage" onClick={focusGame}>
        <iframe
          key={reloadKey}
          ref={iframeRef}
          className="game-frame__iframe"
          src={gameUrl}
          title={title}
          sandbox="allow-scripts allow-same-origin allow-pointer-lock"
          allow="fullscreen; gamepad"
          allowFullScreen
          referrerPolicy="no-referrer"
          onLoad={() => {
            setIframeLoaded(true);
            focusGame();
          }}
        />

        {showOverlay && (
          <div className="game-frame__overlay" role="status">
            {state.status === "loading" ? (
              <>
                <span className="game-frame__spinner" aria-hidden="true" />
                <p>正在加载游戏…</p>
                {progress !== null && (
                  <p className="game-frame__hint">{Math.round(progress * 100)}%</p>
                )}
                {slow && (
                  <div className="game-frame__debug">
                    <p>
                      页面：{iframeLoaded ? "已加载" : "未加载"} · 收到消息：
                      {messageCount}
                    </p>
                    <div className="game-frame__overlay-actions">
                      <a
                        className="game-frame__link"
                        href={gameUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        直接打开游戏
                      </a>
                      <button type="button" onClick={retry}>
                        重试
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <p>{state.error ?? "游戏加载失败"}</p>
                <div className="game-frame__overlay-actions">
                  <a
                    className="game-frame__link"
                    href={gameUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    直接打开游戏
                  </a>
                  <button type="button" onClick={retry}>
                    重试
                  </button>
                  <button type="button" onClick={onExit}>
                    退出
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
