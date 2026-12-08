import { useCallback, useEffect, useState, type FormEvent } from "react";

import { useAuth } from "../lib/authContext";
import {
  createGuild,
  fetchGuild,
  fetchGuildLeaderboard,
  joinGuild,
  leaveGuild,
  type GuildData,
  type GuildLeaderboardEntry,
} from "../lib/guild";

export interface GuildPageProps {
  onBack: () => void;
}

const REASON: Record<string, string> = {
  INVALID_NAME: "公会名需 2–16 个字符",
  NAME_TAKEN: "这个名字已经被使用了",
  ALREADY_IN_GUILD: "你已经加入了一个公会",
  NOT_FOUND: "没有找到这个公会",
};

export function GuildPage({ onBack }: GuildPageProps) {
  const { user, loading, enabled } = useAuth();
  const [guild, setGuild] = useState<GuildData | null>(null);
  const [board, setBoard] = useState<GuildLeaderboardEntry[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [nextGuild, nextBoard] = await Promise.all([
      fetchGuild(),
      fetchGuildLeaderboard(),
    ]);
    setGuild(nextGuild);
    setBoard(nextBoard ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load, user?.id]);

  const act = async (kind: "create" | "join"): Promise<void> => {
    setBusy(true);
    const result = kind === "create" ? await createGuild(name) : await joinGuild(name);
    setBusy(false);
    if (result === null) {
      setMessage("操作失败，请确认 API 已连接");
    } else if (result.ok) {
      setMessage(kind === "create" ? "公会创建成功" : "已加入公会");
      setName("");
      await load();
    } else {
      setMessage(REASON[result.reason] ?? "操作失败");
    }
  };

  const submit = (kind: "create" | "join") => (event: FormEvent) => {
    event.preventDefault();
    void act(kind);
  };

  const leave = async (): Promise<void> => {
    const ok = await leaveGuild();
    if (ok) {
      setMessage("已退出公会");
      await load();
    }
  };

  return (
    <section className="guild-page">
      <button type="button" className="ghost" onClick={onBack}>
        ← 返回游戏库
      </button>

      <header className="guild-head">
        <div>
          <p className="kicker">Guild</p>
          <h1>公会</h1>
          <p className="lede">加入公会，和成员一起冲每周公会榜。</p>
        </div>
      </header>

      {!enabled || loading ? (
        <p className="leaderboard__hint">
          {enabled ? "加载中…" : "账号未配置（本地模式），公会暂不可用。"}
        </p>
      ) : user === null ? (
        <p className="leaderboard__hint">请先登录或创建账号。</p>
      ) : guild === null ? (
        <>
          <form className="guild-form" onSubmit={submit("create")}>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="公会名（2–16 字）"
              aria-label="公会名"
              required
            />
            <button type="submit" className="primary" disabled={busy}>
              创建公会
            </button>
            <button type="button" disabled={busy} onClick={() => void act("join")}>
              加入
            </button>
          </form>
          {message !== null && <p className="passport__message">{message}</p>}
        </>
      ) : (
        <>
          <section className="guild-card">
            <div>
              <p className="kicker">Your Guild</p>
              <h2>{guild.name}</h2>
              <p>
                会长 {guild.owner} · {guild.members.length} 名成员 · 本周{" "}
                {guild.weeklyScore} 分
              </p>
            </div>
            <button type="button" onClick={() => void leave()}>
              退出公会
            </button>
          </section>
          {message !== null && <p className="passport__message">{message}</p>}

          <h2>成员</h2>
          <ul className="friend-list">
            {guild.members.map((member) => (
              <li key={member.id}>
                <span className="account__name">{member.username}</span>
                <span className="friend-list__since">
                  {member.role === "owner" ? "会长" : "成员"}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>本周公会榜</h2>
      {board.length === 0 ? (
        <p className="leaderboard__hint">本周还没有公会成绩。</p>
      ) : (
        <ol className="leaderboard__list">
          {board.map((entry, index) => (
            <li key={entry.id}>
              <span className="leaderboard__rank">#{index + 1}</span>
              <span className="leaderboard__score">{entry.weeklyScore}</span>
              <span className="leaderboard__date">
                {entry.name} · {entry.members} 人 · 会长 {entry.owner}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
