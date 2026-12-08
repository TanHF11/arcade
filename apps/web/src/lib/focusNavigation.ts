export type FocusDirection = "up" | "down" | "left" | "right";

export interface FocusRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 在候选矩形中挑选指定方向上最近的一个。 */
export function pickDirectionalIndex(
  current: FocusRect,
  candidates: readonly FocusRect[],
  direction: FocusDirection,
): number {
  const currentX = current.left + current.width / 2;
  const currentY = current.top + current.height / 2;
  let best = -1;
  let bestScore = Number.POSITIVE_INFINITY;

  candidates.forEach((candidate, index) => {
    const x = candidate.left + candidate.width / 2;
    const y = candidate.top + candidate.height / 2;
    const dx = x - currentX;
    const dy = y - currentY;

    const inDirection =
      (direction === "up" && dy < -2) ||
      (direction === "down" && dy > 2) ||
      (direction === "left" && dx < -2) ||
      (direction === "right" && dx > 2);
    if (!inDirection) {
      return;
    }

    const primary =
      direction === "up" || direction === "down" ? Math.abs(dy) : Math.abs(dx);
    const secondary =
      direction === "up" || direction === "down" ? Math.abs(dx) : Math.abs(dy);
    const score = primary + secondary * 1.8;
    if (score < bestScore) {
      bestScore = score;
      best = index;
    }
  });

  return best;
}
