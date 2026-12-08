import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import type { ActionName } from "@arcade/shared";

import {
  joinControllerSession,
  sendControllerActions,
} from "../lib/controller";

export interface ControllerPageProps {
  code: string;
  onExit: () => void;
}

const BUTTONS: Array<{ action: ActionName; label: string; className?: string }> = [
  { action: "jump", label: "跳跃 / 确认", className: "controller-btn--jump" },
  { action: "attack", label: "攻击 / 直落", className: "controller-btn--attack" },
  { action: "restart", label: "重开", className: "controller-btn--restart" },
];

export function ControllerPage({ code, onExit }: ControllerPageProps) {
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState("连接中…");
  const pressed = useRef(new Set<ActionName>());
  const tokenRef = useRef<string | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    void joinControllerSession(code).then((next) => {
      if (cancelled) {
        return;
      }
      if (next === null) {
        setStatus("会话不存在或已过期，请在电脑上重新打开手机手柄");
      } else {
        tokenRef.current = next.controllerToken;
        setToken(next.controllerToken);
        setStatus("已连接，可以使用了");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [code]);

  useEffect(() => {
    return () => {
      if (token !== null && pressed.current.size > 0) {
        void sendControllerActions(
          code,
          token,
          Array.from(pressed.current, (a) => ({ a, p: "up" as const })),
        );
        pressed.current.clear();
      }
    };
  }, [code, token]);

  const send = (action: ActionName, phase: "down" | "up"): void => {
    const currentToken = tokenRef.current;
    if (currentToken === null) {
      return;
    }
    queue.current = queue.current
      .then(() =>
        sendControllerActions(code, currentToken, [{ a: action, p: phase }]),
      )
      .then(() => undefined)
      .catch(() => undefined);
  };

  const press = (action: ActionName) => (): void => {
    pressed.current.add(action);
    send(action, "down");
  };

  const release = (action: ActionName) => (): void => {
    if (pressed.current.delete(action)) {
      send(action, "up");
    }
  };

  const buttonProps = (action: ActionName) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // synthetic pointer or unsupported capture
      }
      press(action)();
    },
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      release(action)();
    },
    onPointerCancel: () => release(action)(),
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
  });

  return (
    <section className="controller-page">
      <header className="controller-head">
        <p className="kicker">Phone Controller</p>
        <h1>手机手柄</h1>
        <p>{status}</p>
        <p className="controller-code">房间 {code}</p>
        <button type="button" className="ghost" onClick={onExit}>
          退出
        </button>
      </header>

      <div className="controller-pad">
        <div className="controller-dpad">
          <button
            type="button"
            className="controller-btn controller-btn--up"
            {...buttonProps("up")}
          >
            ↑
          </button>
          <div className="controller-dpad__row">
            <button
              type="button"
              className="controller-btn"
              {...buttonProps("left")}
            >
              ←
            </button>
            <button
              type="button"
              className="controller-btn"
              {...buttonProps("down")}
            >
              ↓
            </button>
            <button
              type="button"
              className="controller-btn"
              {...buttonProps("right")}
            >
              →
            </button>
          </div>
        </div>

        <div className="controller-actions">
          {BUTTONS.map((button) => (
            <button
              key={button.action}
              type="button"
              className={`controller-btn ${button.className ?? ""}`}
              {...buttonProps(button.action)}
            >
              {button.label}
            </button>
          ))}
        </div>
      </div>

      <p className="controller-hint">
        按住方向键移动，松开停止；按钮支持跳跃、攻击和重开。
      </p>
    </section>
  );
}
