import { useEffect, useState, type FormEvent } from "react";

import { useAuth } from "../lib/authContext";
import {
  fetchDanmaku,
  postDanmaku,
  type DanmakuMessage,
} from "../lib/danmaku";

export interface DanmakuProps {
  gameId: string;
}

export function Danmaku({ gameId }: DanmakuProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<DanmakuMessage[]>([]);
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<void> => {
      const next = await fetchDanmaku(gameId);
      if (!cancelled && next !== null) {
        setMessages(next.slice(-30));
      }
    };
    void load();
    const timer = setInterval(() => void load(), 10_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [gameId]);

  const send = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (text.trim().length === 0) {
      return;
    }
    const sent = await postDanmaku(gameId, text);
    if (sent === null) {
      setMessage("发送失败");
      return;
    }
    setText("");
    setMessage(null);
    setMessages((current) => [...current, sent].slice(-30));
  };

  return (
    <div className="danmaku">
      <div className="danmaku__messages" aria-live="polite">
        {messages.length === 0 ? (
          <span className="danmaku__empty">还没有弹幕，来一条吧</span>
        ) : (
          messages.map((item) => (
            <span className="danmaku__item" key={item.id}>
              <strong>{item.player}</strong> {item.text}
            </span>
          ))
        )}
      </div>
      <form className="danmaku__form" onSubmit={(event) => void send(event)}>
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={40}
          placeholder={user === null ? "登录后可发弹幕" : "发一条弹幕…"}
          aria-label="弹幕内容"
          disabled={user === null}
        />
        <button type="submit" disabled={user === null || text.trim().length === 0}>
          发送
        </button>
        {message !== null && <span className="danmaku__error">{message}</span>}
      </form>
    </div>
  );
}
