import { useCallback, useEffect, useState, type FormEvent } from "react";

import { GAMES } from "../games";
import { useAuth } from "../lib/authContext";
import {
  createChallenge,
  fetchChallenges,
  likeChallenge,
  playChallenge,
  type ChallengeView,
} from "../lib/challenges";

export interface ChallengesPageProps {
  onBack: () => void;
  onPlay: (gameId: string, seed: number) => void;
}

export function ChallengesPage({ onBack, onPlay }: ChallengesPageProps) {
  const { user } = useAuth();
  const [challenges, setChallenges] = useState<ChallengeView[]>([]);
  const [gameId, setGameId] = useState(GAMES[0]?.slug ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [seed, setSeed] = useState("");
  const [targetScore, setTargetScore] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const next = await fetchChallenges();
    setChallenges(next ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setBusy(true);
    const seedNumber = seed.trim().length === 0 ? undefined : Number(seed);
    const targetNumber =
      targetScore.trim().length === 0 ? undefined : Number(targetScore);
    const result = await createChallenge({
      gameId,
      title,
      description,
      seed:
        seedNumber !== undefined && Number.isInteger(seedNumber)
          ? seedNumber
          : undefined,
      targetScore:
        targetNumber !== undefined && Number.isInteger(targetNumber)
          ? targetNumber
          : undefined,
    });
    setBusy(false);
    if (result === null) {
      setMessage("创建失败，请确认已登录且 API 已连接");
    } else if (result.ok) {
      setMessage(`已发布「${result.challenge.title}」`);
      setTitle("");
      setDescription("");
      setSeed("");
      setTargetScore("");
      await load();
    } else {
      setMessage("标题需 2–40 字，种子需为 0–4294967295");
    }
  };

  const start = async (challenge: ChallengeView): Promise<void> => {
    await playChallenge(challenge.id);
    onPlay(challenge.gameId, challenge.seed);
  };

  const toggleLike = async (challenge: ChallengeView): Promise<void> => {
    const result = await likeChallenge(challenge.id);
    if (result !== null) {
      setChallenges((current) =>
        current.map((item) =>
          item.id === challenge.id
            ? { ...item, liked: result.liked, likes: result.likes }
            : item,
        ),
      );
    }
  };

  return (
    <section className="challenges-page">
      <button type="button" className="ghost" onClick={onBack}>
        ← 返回游戏库
      </button>

      <header className="challenges-head">
        <p className="kicker">Creator Levels</p>
        <h1>社区种子关卡</h1>
        <p className="lede">
          用固定种子给现有游戏做一张社区关卡；玩家可以挑战、点赞和比较分数。
        </p>
      </header>

      <form className="challenge-form" onSubmit={(event) => void create(event)}>
        <div className="challenge-form__row">
          <label>
            游戏
            <select value={gameId} onChange={(event) => setGameId(event.target.value)}>
              {GAMES.map((game) => (
                <option key={game.slug} value={game.slug}>
                  {game.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            种子（留空随机）
            <input
              value={seed}
              onChange={(event) => setSeed(event.target.value)}
              inputMode="numeric"
              placeholder="0–4294967295"
            />
          </label>
          <label>
            目标分（可选）
            <input
              value={targetScore}
              onChange={(event) => setTargetScore(event.target.value)}
              inputMode="numeric"
              placeholder="例如 500"
            />
          </label>
        </div>
        <label>
          标题
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：蛇形 12345"
            required
          />
        </label>
        <label>
          描述
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="一句话说明玩法或目标"
            maxLength={140}
          />
        </label>
        <div className="challenge-form__actions">
          <button type="submit" className="primary" disabled={busy || user === null}>
            {user === null ? "登录后发布" : busy ? "发布中…" : "发布关卡"}
          </button>
          {message !== null && <span className="passport__message">{message}</span>}
        </div>
      </form>

      <h2>最新关卡</h2>
      {challenges.length === 0 ? (
        <p className="leaderboard__hint">还没有社区关卡，发布第一张吧。</p>
      ) : (
        <div className="challenge-list">
          {challenges.map((challenge) => (
            <article className="challenge-card" key={challenge.id}>
              <div className="challenge-card__head">
                <span className="badge">
                  {GAMES.find((game) => game.slug === challenge.gameId)?.title ??
                    challenge.gameId}
                </span>
                <span className="challenge-card__creator">
                  {challenge.creatorName}
                </span>
              </div>
              <h3>{challenge.title}</h3>
              <p>{challenge.description || "没有描述"}</p>
              <div className="challenge-card__meta">
                <span>种子 {challenge.seed}</span>
                {challenge.targetScore > 0 && (
                  <span>目标 {challenge.targetScore}</span>
                )}
                <span>{challenge.plays} 次挑战</span>
              </div>
              <div className="challenge-card__actions">
                <button
                  type="button"
                  className="primary"
                  onClick={() => void start(challenge)}
                >
                  挑战
                </button>
                <button type="button" onClick={() => void toggleLike(challenge)}>
                  {challenge.liked ? "♥" : "♡"} {challenge.likes}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
