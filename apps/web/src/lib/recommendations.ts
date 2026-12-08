export interface RecommendationGame {
  slug: string;
  title: string;
  tags: string[];
}

const STORAGE_KEY = "arcade.recent.games";
const MAX_RECENT = 8;

export function loadPlayedGames(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string").slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

export function recordPlayedGame(slug: string): void {
  try {
    const current = loadPlayedGames().filter((value) => value !== slug);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([slug, ...current].slice(0, MAX_RECENT)),
    );
  } catch {
    // ignore storage failures
  }
}

/** 基于最近玩过的标签做轻量推荐；没有历史时返回游戏库前几款。 */
export function recommendGames<T extends RecommendationGame>(
  games: readonly T[],
  played: readonly string[],
  limit = 3,
): T[] {
  if (games.length === 0) {
    return [];
  }
  if (played.length === 0) {
    return games.slice(0, limit);
  }

  const bySlug = new Map(games.map((game) => [game.slug, game]));
  const tags = new Set<string>();
  for (const slug of played.slice(0, 3)) {
    for (const tag of bySlug.get(slug)?.tags ?? []) {
      tags.add(tag);
    }
  }

  const recent = new Set(played);
  const scored = games
    .filter((game) => !recent.has(game.slug))
    .map((game) => ({
      game,
      score: game.tags.reduce((total, tag) => total + (tags.has(tag) ? 1 : 0), 0),
    }))
    .sort((a, b) => b.score - a.score || a.game.title.localeCompare(b.game.title));

  return scored.slice(0, limit).map((entry) => entry.game);
}
