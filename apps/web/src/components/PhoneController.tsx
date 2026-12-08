import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import type { ActionName } from "@arcade/shared";

import {
  closeControllerSession,
  createControllerSession,
  pollControllerActions,
  type ControllerSession,
} from "../lib/controller";

export interface PhoneControllerProps {
  onAction: (action: ActionName, phase: "down" | "up") => void;
  onClose: () => void;
}

export function PhoneController({ onAction, onClose }: PhoneControllerProps) {
  const [session, setSession] = useState<ControllerSession | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [status, setStatus] = useState("创建手柄会话…");
  const [copied, setCopied] = useState(false);
  const actionRef = useRef(onAction);
  actionRef.current = onAction;
  const held = useRef(new Set<ActionName>());

  const releaseAll = (): void => {
    for (const action of held.current) {
      actionRef.current(action, "up");
    }
    held.current.clear();
  };

  useEffect(() => releaseAll, []);

  useEffect(() => {
    let cancelled = false;
    let active: ControllerSession | null = null;

    void createControllerSession().then((next) => {
      if (next === null) {
        if (!cancelled) {
          setStatus("创建失败，请确认 API 已连接");
        }
        return;
      }
      if (cancelled) {
        void closeControllerSession(next.code, next.hostToken);
        return;
      }
      active = next;
      setSession(next);
      setStatus("等待手机加入…");
    });

    return () => {
      cancelled = true;
      if (active !== null) {
        void closeControllerSession(active.code, active.hostToken);
      }
    };
  }, []);

  const link =
    session === null
      ? null
      : `${window.location.origin}${window.location.pathname}#/controller/${session.code}`;

  useEffect(() => {
    if (link === null) {
      return;
    }
    void QRCode.toDataURL(link, {
      margin: 1,
      width: 220,
      color: { dark: "#0b0e14", light: "#ffffff" },
    }).then(setQr);
  }, [link]);

  useEffect(() => {
    if (session === null) {
      return;
    }
    let after = 0;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async (): Promise<void> => {
      const result = await pollControllerActions(
        session.code,
        session.hostToken,
        after,
      );
      if (stopped) {
        return;
      }
      if (result === null) {
        releaseAll();
        setStatus("会话已失效，请重新打开手机手柄");
        return;
      }
      if (result.actions.length > 0) {
        setStatus("手机已连接 · 操作中");
        for (const action of result.actions) {
          if (action.p === "down") {
            held.current.add(action.a);
          } else {
            held.current.delete(action.a);
          }
          actionRef.current(action.a, action.p);
          after = Math.max(after, action.id);
        }
      }
      if (!stopped) {
        timer = setTimeout(() => void poll(), 250);
      }
    };

    void poll();
    return () => {
      stopped = true;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    };
  }, [session]);

  const close = (): void => {
    releaseAll();
    if (session !== null) {
      void closeControllerSession(session.code, session.hostToken);
    }
    onClose();
  };

  const copy = async (): Promise<void> => {
    if (link === null) {
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="phone-controller">
      <div className="phone-controller__head">
        <div>
          <p className="kicker">Phone Controller</p>
          <h2>手机变手柄</h2>
          <p>{status}</p>
        </div>
        <button type="button" onClick={close}>
          关闭
        </button>
      </div>

      {session === null ? (
        <p className="leaderboard__hint">{status}</p>
      ) : (
        <div className="phone-controller__body">
          {qr !== null && (
            <img className="phone-controller__qr" src={qr} alt="手机手柄二维码" />
          )}
          <div className="phone-controller__info">
            <span className="phone-controller__code">{session.code}</span>
            <p>手机扫码，或打开下面的链接：</p>
            <code>{link}</code>
            <button type="button" onClick={() => void copy()}>
              {copied ? "已复制" : "复制链接"}
            </button>
            <p className="leaderboard__hint">
              手机和电脑需要能打开同一个站点；手柄输入通过 API 轮询转发。
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
