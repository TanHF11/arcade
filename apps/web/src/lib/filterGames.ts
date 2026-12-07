export interface FilterableGame {
  title: string;
  description: string;
  tags: string[];
}

/** 按关键词与标签筛选游戏；query 为空且 tag 为 null 时返回全部。 */
export function filterGames<T extends FilterableGame>(
  games: readonly T[],
  query: string,
  tag: string | null,
): T[] {
  const keyword = query.trim().toLowerCase();

  return games.filter((game) => {
    if (tag !== null && !game.tags.includes(tag)) {
      return false;
    }
    if (keyword.length === 0) {
      return true;
    }

    return (
      game.title.toLowerCase().includes(keyword) ||
      game.description.toLowerCase().includes(keyword) ||
      game.tags.some((item) => item.toLowerCase().includes(keyword))
    );
  });
}

/** 收集所有标签并排序去重。 */
export function collectTags(games: readonly { tags: string[] }[]): string[] {
  return [...new Set(games.flatMap((game) => game.tags))].sort((a, b) =>
    a.localeCompare(b, "zh-Hans-CN"),
  );
}
