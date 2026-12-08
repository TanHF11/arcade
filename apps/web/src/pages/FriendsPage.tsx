import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { InputMode } from "@arcade/shared";

import { GAMES, INPUT_MODE_LABEL } from "../games";
import { useAuth } from "../lib/authContext";
import {
  addFriend,
  fetchFriendLeaderboard,
  fetchFriends,
  removeFriend,
  type Friend,
  type FriendScore,
} from "../lib/friends";
import {
  createRelay,
  fetchRelays,
  type RelayList,
} from "../lib/relays";

export interface FriendsPageProps {
  onBack: () => void;
}

const REASON_LABEL: Record<string, string> = {
  NOT_FOUND: "没有找到这个用户名",
  SELF: "不能添加自己",
  ALREADY_FRIENDS: "已经是好友了",
  NETWORK: "网络不可用",
};

export function FriendsPage({ onBack }: FriendsPageProps) {
  const { user, loading, enabled } = useAuth();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [scores, setScores] = useState<FriendScore[]>([]);
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [gameSlug, setGameSlug] = useState(GAMES[0]?.slug ?? "");
  const [inputMode, setInputMode] = useState<InputMode>("keyboard");
  const [relays, setRelays] = useState<RelayList>({ incoming: [], outgoing: [] });

  const loadFriends = useCallback(async () => {
    const next = await fetchFriends();
    setFriends(next ?? []);
  }, []);

  const loadScores = useCallback(async () => {
    if (gameSlug.length === 0) {
      return;
    }
    const next = await fetchFriendLeaderboard(gameSlug, inputMode);
    setScores(next ?? []);
  }, [gameSlug, inputMode]);

  const loadRelays = useCallback(async () => {
    const next = await fetchRelays();
    if (next !== null) {
      setRelays(next);
    }
  }, []);

  useEffect(() => {
    void loadFriends();
    void loadRelays();
  }, [loadFriends, loadRelays, user?.id]);

  useEffect(() => {
    void loadScores();
  }, [loadScores, friends.length]);

  const add = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setBusy(true);
    const result = await addFriend(username);
    setBusy(false);

    if (result === null) {
      setMessage("添加失败，请确认 API 已连接");
    } else if (result.ok) {
      setMessage(`已添加 ${result.friend.username}`);
      setUsername("");
      await loadFriends();
      await loadScores();
    } else {
      setMessage(REASON_LABEL[result.reason] ?? "添加失败");
    }
  };

  const remove = async (friend: Friend): Promise<void> => {
    const ok = await removeFriend(friend.id);
    if (ok) {
      setMessage(`已移除 ${friend.username}`);
      await loadFriends();
      await loadScores();
      await loadRelays();
    }
  };

  const startRelay = async (friend: Friend): Promise<void> => {
    const result = await createRelay(friend.id, gameSlug);
    if (result === null) {
      setMessage("发起失败，请确认 API 已连接");
    } else if (result.ok) {
      setMessage(
        `已向 ${friend.username} 发起接力，目标 ${result.relay.targetScore} 分`,
      );
      await loadRelays();
    } else if (result.reason === "NO_SCORE") {
      setMessage("先在这个游戏留下成绩，才能发起接力");
    } else {
      setMessage("发起失败");
    }
  };

  return (
    <section className="friends-page">
      <button type="button" className="ghost" onClick={onBack}>
        ← 返回游戏库
      </button>

      <header className="friends-head">
        <p className="kicker">Friends</p>
        <h1>好友</h1>
        <p className="lede">添加好友后可以对比各游戏最高分。</p>
      </header>

      {!enabled || loading ? (
        <p className="leaderboard__hint">
          {enabled ? "加载中…" : "账号未配置（本地模式），好友暂不可用。"}
        </p>
      ) : user === null ? (
        <p className="leaderboard__hint">请先登录或创建账号。</p>
      ) : (
        <>
          <form className="friends-add" onSubmit={(event) => void add(event)}>
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="好友用户名"
              aria-label="好友用户名"
              required
            />
            <button type="submit" className="primary" disabled={busy}>
              {busy ? "添加中…" : "添加好友"}
            </button>
          </form>

          {message !== null && <p className="passport__message">{message}</p>}

          <h2>好友列表</h2>
          {friends.length === 0 ? (
            <p className="leaderboard__hint">还没有好友，输入用户名添加一个。</p>
          ) : (
            <ul className="friend-list">
              {friends.map((friend) => (
                <li key={friend.id}>
                  <span className="account__name">{friend.username}</span>
                  <span className="friend-list__since">
                    加好友于 {new Date(friend.friendsSince).toLocaleDateString()}
                  </span>
                  <button type="button" onClick={() => void startRelay(friend)}>
                    接力
                  </button>
                  <button type="button" onClick={() => void remove(friend)}>
                    移除
                  </button>
                </li>
              ))}
            </ul>
          )}

          <h2>好友榜</h2>
          <div className="friends-filters">
            <select
              value={gameSlug}
              onChange={(event) => setGameSlug(event.target.value)}
              aria-label="选择游戏"
            >
              {GAMES.map((game) => (
                <option key={game.slug} value={game.slug}>
                  {game.title}
                </option>
              ))}
            </select>
            <select
              value={inputMode}
              onChange={(event) => setInputMode(event.target.value as InputMode)}
              aria-label="输入方式"
            >
              {(["keyboard", "gamepad", "touch"] as const).map((mode) => (
                <option key={mode} value={mode}>
                  {INPUT_MODE_LABEL[mode]}
                </option>
              ))}
            </select>
          </div>

          {scores.length === 0 ? (
            <p className="leaderboard__hint">这个筛选下还没有成绩。</p>
          ) : (
            <ol className="leaderboard__list">
              {scores.map((entry) => (
                <li key={entry.userId}>
                  <span className="leaderboard__rank">#{scores.indexOf(entry) + 1}</span>
                  <span className="leaderboard__score">{entry.score}</span>
                  <span className="leaderboard__date">
                    {entry.username}
                    {entry.isSelf ? "（我）" : ""}
                  </span>
                </li>
              ))}
            </ol>
          )}

          <h2>接力挑战</h2>
          <p className="leaderboard__hint">
            用当前选中的游戏向好友发起接力：好友在任意一局超过目标分即完成。
          </p>
          {relays.incoming.length + relays.outgoing.length === 0 ? (
            <p className="leaderboard__hint">还没有接力，点好友旁的「接力」发起。</p>
          ) : (
            <ul className="relay-list">
              {[...relays.incoming, ...relays.outgoing].map((relay) => (
                <li key={relay.id}>
                  <strong>
                    {relay.challenger.name} → {relay.opponent.name}
                  </strong>
                  <span>
                    {GAMES.find((game) => game.slug === relay.gameId)?.title ??
                      relay.gameId}{" "}
                    · 目标 {relay.targetScore} 分
                  </span>
                  <span
                    className={
                      relay.status === "completed"
                        ? "relay-list__done"
                        : "relay-list__pending"
                    }
                  >
                    {relay.status === "completed" ? "已完成" : "进行中"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
