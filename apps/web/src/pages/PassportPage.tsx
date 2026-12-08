import { useCallback, useEffect, useState } from "react";

import { claimActivity } from "../lib/activities";
import { useAuth } from "../lib/authContext";
import { useCosmetics } from "../lib/cosmetics";
import {
  REASON_LABEL,
  claimDaily,
  fetchProfile,
  fetchTransactions,
  type ProfileData,
  type WalletTransaction,
} from "../lib/progress";
import {
  claimSeasonTier,
  fetchSeason,
  type SeasonData,
} from "../lib/season";

export interface PassportPageProps {
  onBack: () => void;
  onShop: () => void;
}

type LoadState = "loading" | "ready" | "error";

const CABINET_LABEL: Record<string, string> = {
  "cabinet-neon": "霓虹机台",
  "cabinet-wood": "木质机台",
  "cabinet-void": "深空机台",
};

export function PassportPage({ onBack, onShop }: PassportPageProps) {
  const { user, loading, enabled } = useAuth();
  const cosmetics = useCosmetics();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [season, setSeason] = useState<SeasonData | null>(null);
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
    const [nextProfile, nextTransactions, nextSeason] = await Promise.all([
      fetchProfile(),
      fetchTransactions(20),
      fetchSeason(),
    ]);

    if (nextProfile === null) {
      setState("error");
      return;
    }

    setProfile(nextProfile);
    setTransactions(nextTransactions ?? []);
    setSeason(nextSeason);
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

  const claimSeasonReward = async (tierId: string): Promise<void> => {
    const result = await claimSeasonTier(tierId);
    if (result === null) {
      setMessage("领取失败，请确认 API 已连接");
    } else if (result.ok) {
      setMessage(
        result.reward.type === "coins"
          ? `+${result.reward.amount} 街机币`
          : "外观奖励已发放，可去商店装备",
      );
      await load();
    } else if (result.reason === "ALREADY_CLAIMED") {
      setMessage("这个奖励已经领过了");
    } else if (result.reason === "LOCKED") {
      setMessage("经验还不够，继续游戏提升赛季等级");
    } else {
      setMessage("赛季奖励暂时不可领取");
    }
  };

  const seasonProgress =
    season === null
      ? 0
      : season.nextXp === null
        ? 100
        : Math.min(100, Math.round((season.xp / Math.max(1, season.nextXp)) * 100));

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
              {profile.dailyClaimed
                ? "今日已领取"
                : claiming
                  ? "领取中…"
                  : `领取每日 +${profile.dailyCoins}`}
            </button>
          </div>

          {message !== null && <p className="passport__message">{message}</p>}

          {season !== null && (
            <section className="season">
              <div className="season__head">
                <div>
                  <p className="kicker">Season Pass</p>
                  <h2>{season.name}</h2>
                  <p className="season__dates">
                    {season.active
                      ? `${new Date(season.startsAt).toLocaleDateString()} – ${new Date(season.endsAt).toLocaleDateString()}`
                      : "当前赛季未开放"}
                  </p>
                </div>
                <div className="season__level">
                  <strong>Lv.{season.level}</strong>
                  <span>{season.xp} XP</span>
                </div>
              </div>

              <div className="season__bar" aria-hidden="true">
                <span style={{ width: `${seasonProgress}%` }} />
              </div>
              <p className="season__progress">
                对局 {season.runs} · 每日挑战 {season.dailyRuns} · 不同游戏{" "}
                {season.distinctGames}
                {season.nextXp !== null
                  ? ` · 距离下一档 ${Math.max(0, season.nextXp - season.xp)} XP`
                  : " · 已到最高档"}
              </p>

              <div className="season__tiers">
                {season.tiers.map((tier) => (
                  <article
                    key={tier.id}
                    className={`season-tier ${
                      tier.claimed
                        ? "season-tier--claimed"
                        : tier.claimable
                          ? "season-tier--ready"
                          : ""
                    }`}
                  >
                    <span className="season-tier__level">Lv.{tier.level}</span>
                    <strong>{tier.name}</strong>
                    <span className="season-tier__reward">
                      {tier.rewardLabel}
                    </span>
                    <span className="season-tier__xp">
                      {tier.unlocked ? "已解锁" : `${tier.xp} XP`}
                    </span>
                    <button
                      type="button"
                      disabled={!tier.claimable}
                      onClick={() => void claimSeasonReward(tier.id)}
                    >
                      {tier.claimed
                        ? "已领取"
                        : tier.claimable
                          ? "领取"
                          : tier.unlocked
                            ? "待开放"
                            : "未解锁"}
                    </button>
                  </article>
                ))}
              </div>
            </section>
          )}

          <section
            className="arcade-corner"
            data-cabinet={cosmetics.cabinet ?? "cabinet-neon"}
          >
            <div className="arcade-corner__info">
              <p className="kicker">My Arcade Corner</p>
              <h2>我的街机角</h2>
              <p>
                当前机台：
                {CABINET_LABEL[cosmetics.cabinet ?? ""] ?? "默认机台"}
              </p>
              <button type="button" onClick={onShop}>
                更换机台皮肤
              </button>
            </div>
            <div className="arcade-corner__cabinet">
              <div className="arcade-corner__marquee">PLAYER 1</div>
              <div className="arcade-corner__screen">
                <span
                  className={`account__name ${
                    cosmetics.frame === null
                      ? ""
                      : `account__name--${cosmetics.frame}`
                  }`}
                >
                  {user?.type === "registered" ? user.username : "游客"}
                </span>
                <small>READY</small>
              </div>
              <div className="arcade-corner__panel" />
            </div>
          </section>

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
