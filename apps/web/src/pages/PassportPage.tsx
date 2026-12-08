import { useCallback, useEffect, useState } from "react";

import { claimActivity } from "../lib/activities";
import { useAuth } from "../lib/authContext";
import {
  REASON_LABEL,
  claimDaily,
  fetchProfile,
  fetchTransactions,
  type ProfileData,
  type WalletTransaction,
} from "../lib/progress";

export interface PassportPageProps {
  onBack: () => void;
  onShop: () => void;
}

type LoadState = "loading" | "ready" | "error";

export function PassportPage({ onBack, onShop }: PassportPageProps) {
  const { user, loading, enabled } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [state, setState] = useState<LoadState>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);

  const load = useCallback(async () => {
    if (!enabled) {
      setState("error");
      return;
    }

    setState("loading");
    const [nextProfile, nextTransactions] = await Promise.all([
      fetchProfile(),
      fetchTransactions(20),
    ]);

    if (nextProfile === null) {
      setState("error");
      return;
    }

    setProfile(nextProfile);
    setTransactions(nextTransactions ?? []);
    setState("ready");
  }, [enabled]);

  useEffect(() => {
    void load();
  }, [load, user?.id]);

  const claim = async (): Promise<void> => {
    setClaiming(true);
    const result = await claimDaily();
    setClaiming(false);

    if (result === null) {
      setMessage("领取失败，请确认 API 已连接");
    } else if (result.ok) {
      setMessage(`+${result.amount} 街机币`);
      await load();
    } else if (result.reason === "ALREADY_CLAIMED") {
      setMessage("今天已经领过了");
    } else {
      setMessage("领取失败");
    }
  };

  const claimActivityReward = async (activityId: string): Promise<void> => {
    const result = await claimActivity(activityId);
    if (result === null) {
      setMessage("领取失败，请确认 API 已连接");
    } else if (result.ok) {
      setMessage(`+${result.reward} 街机币`);
      await load();
    } else if (result.reason === "ALREADY_CLAIMED") {
      setMessage("这个活动已经领过了");
    } else if (result.reason === "NOT_COMPLETE") {
      setMessage("还没完成活动条件");
    } else {
      setMessage("活动暂时不可领取");
    }
  };

  return (
    <section className="passport">
      <button type="button" className="ghost" onClick={onBack}>
        ← 返回游戏库
      </button>

      <header className="passport__head">
        <div>
          <p className="kicker">Game Passport</p>
          <h1>游戏护照</h1>
          <p className="lede">
            {user?.type === "registered" ? user.username : "游客"} · 成就与街机币会随账号同步
          </p>
        </div>
        <button type="button" className="primary" onClick={onShop}>
          商店
        </button>
      </header>

      {!enabled ? (
        <p className="leaderboard__hint">账号未配置（本地模式），护照暂不可用。</p>
      ) : loading || state === "loading" ? (
        <p className="leaderboard__hint">加载中…</p>
      ) : state === "error" || profile === null ? (
        <p className="leaderboard__hint">
          护照暂不可用，请确认 `npm run dev:api` 已启动并已登录。
        </p>
      ) : (
        <>
          <div className="passport__stats">
            <div className="passport__stat">
              <span>等级</span>
              <strong>Lv.{profile.level}</strong>
            </div>
            <div className="passport__stat">
              <span>街机币</span>
              <strong>{profile.balance}</strong>
            </div>
            <div className="passport__stat">
              <span>成就</span>
              <strong>
                {profile.unlockedCount}/{profile.achievements.length}
              </strong>
            </div>
            <div className="passport__stat">
              <span>手柄局数</span>
              <strong>{profile.gamepadRuns}</strong>
            </div>
            <button
              type="button"
              className="primary"
              onClick={() => void claim()}
              disabled={profile.dailyClaimed || claiming}
            >
              {profile.dailyClaimed ? "今日已领取" : claiming ? "领取中…" : "领取每日 +10"}
            </button>
          </div>

          {message !== null && <p className="passport__message">{message}</p>}

          {profile.activities.length > 0 && (
            <>
              <h2>活动</h2>
              <ul className="activity-list">
                {profile.activities.map((activity) => (
                  <li key={activity.id} className="activity">
                    <div>
                      <strong>{activity.name}</strong>
                      <p>{activity.description}</p>
                      <span>
                        +{activity.reward} 币
                        {activity.target > 0
                          ? ` · 进度 ${activity.progress}/${activity.target}`
                          : ""}{" "}
                        · 截止 {new Date(activity.endsAt).toLocaleDateString()}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={activity.claimed || !activity.claimable}
                      onClick={() => void claimActivityReward(activity.id)}
                    >
                      {activity.claimed
                        ? "已领取"
                        : activity.target > 0
                          ? `${activity.progress}/${activity.target}`
                          : "领取"}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h2>成就</h2>
          <div className="achievement-grid">
            {profile.achievements.map((achievement) => {
              const unlocked = achievement.unlockedAt !== null;
              return (
                <article
                  key={achievement.code}
                  className={`achievement ${unlocked ? "achievement--unlocked" : ""}`}
                >
                  <div className="achievement__title">
                    <strong>{achievement.name}</strong>
                    <span>+{achievement.reward} 币</span>
                  </div>
                  <p>{achievement.description}</p>
                  <span className="achievement__state">
                    {unlocked
                      ? `已解锁 · ${new Date(achievement.unlockedAt ?? 0).toLocaleDateString()}`
                      : "未解锁"}
                  </span>
                </article>
              );
            })}
          </div>

          <h2>街机币流水</h2>
          {transactions.length === 0 ? (
            <p className="leaderboard__hint">还没有流水，玩一局或领取每日奖励。</p>
          ) : (
            <ul className="ledger">
              {transactions.map((transaction) => (
                <li key={transaction.id}>
                  <span className={`ledger__delta ${transaction.delta >= 0 ? "ledger__delta--plus" : ""}`}>
                    {transaction.delta > 0 ? `+${transaction.delta}` : transaction.delta}
                  </span>
                  <span className="ledger__reason">
                    {REASON_LABEL[transaction.reason] ?? transaction.reason}
                  </span>
                  <span className="ledger__balance">余额 {transaction.balanceAfter}</span>
                  <span className="ledger__date">
                    {new Date(transaction.createdAt).toLocaleString()}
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
