import { DEFAULT_INPUT_MAP } from "@arcade/input";
import {
  createBridge,
  type HostToGameMessages,
  type InitPayload,
  type GameToHostMessages,
  type ReplayRecord,
} from "@arcade/bridge";
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import type { GameMeta } from "../games";

export interface ReplayPlayerProps {
  game: GameMeta;
  replay: ReplayRecord;
}

/** 最小回放容器：握手后直接下发 host:replayPlay。 */
export function ReplayPlayer({ game, replay }: ReplayPlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [status, setStatus] = useState("加载回放…");

  const gameUrl = useMemo(() => {
    const url = new URL(game.url, window.location.href);
    url.searchParams.set("host", window.location.origin);
    return url.toString();
  }, [game.url]);

  const gameOrigin = useMemo(() => new URL(gameUrl).origin, [gameUrl]);
  const sameOrigin = gameOrigin === window.location.origin;

  useLayoutEffect(() => {
    const bridge = createBridge<HostToGameMessages, GameToHostMessages>({
      targetOrigin: sameOrigin ? "*" : gameOrigin,
      allowedOrigins: sameOrigin ? [gameOrigin, "null"] : [gameOrigin],
      getTarget: () => iframeRef.current?.contentWindow ?? null,
      getSelf: () => window,
      getExpectedSource: () => iframeRef.current?.contentWindow ?? null,
      onError: (error) => setStatus(`回放失败：${error.message}`),
    });

    let handshaken = false;
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    bridge.start();

    const unsubscribe = [
      bridge.on("game:ready", () => {
        if (handshaken) {
          return;
        }
        handshaken = true;
        const payload: InitPayload = {
          runId: `replay-${Date.now()}`,
          runToken: "replay",
          mode: "normal",
          seed: replay.seed,
          player: { id: "replay", nickname: "回放", isGuest: true },
          inputMap: DEFAULT_INPUT_MAP,
          save: null,
          config: {
            locale: navigator.language,
            reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)")
              .matches,
            volume: 0,
          },
        };
        try {
          bridge.send("host:init", payload);
          bridge.send("host:replayPlay", { replay });
          setStatus("回放中…");
          endTimer = setTimeout(
            () => setStatus("回放结束"),
            (replay.totalTicks / Math.max(1, replay.tickRate)) * 1000 + 800,
          );
        } catch (error) {
          setStatus(
            error instanceof Error ? error.message : "回放启动失败",
          );
        }
      }),
      bridge.on("game:over", () => setStatus("回放结束")),
    ];

    return () => {
      if (endTimer !== undefined) {
        clearTimeout(endTimer);
      }
      for (const off of unsubscribe) {
        off();
      }
      bridge.stop();
    };
  }, [gameOrigin, replay, sameOrigin]);

  return (
    <div className="replay-player">
      <div className="replay-player__bar">
        <span>{game.title} · 榜一回放</span>
        <span>{status}</span>
      </div>
      <div className="replay-player__stage">
        <iframe
          ref={iframeRef}
          className="replay-player__iframe"
          src={gameUrl}
          title={`${game.title} replay`}
          sandbox="allow-scripts allow-same-origin"
        />
      </div>
      <p className="replay-player__hint">
        回放由输入日志驱动，不接收键盘输入；结束或出错可直接返回。
      </p>
    </div>
  );
}
