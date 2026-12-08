import type { ArcadeRenderMeta } from "@arcade/game-runtime";

import type { MemorySnapshot } from "./game";

const CARD_COLORS = [
  "",
  "#5eead4",
  "#a78bfa",
  "#facc15",
  "#fb923c",
  "#f472b6",
  "#60a5fa",
  "#4ade80",
  "#f87171",
];

const SIZE = 4;

export function renderMemory(
  context: CanvasRenderingContext2D,
  snapshot: MemorySnapshot,
  meta: ArcadeRenderMeta,
): void {
  context.fillStyle = "#0b0e14";
  context.fillRect(0, 0, 960, 540);

  const card = 88;
  const gap = 12;
  const board = SIZE * card + (SIZE + 1) * gap;
  const left = (960 - board) / 2;
  const top = (540 - board) / 2 + 20;

  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const index = y * SIZE + x;
      const cardX = left + gap + x * (card + gap);
      const cardY = top + gap + y * (card + gap);
      const value = snapshot.cards[index] ?? 0;
      const isMatched = snapshot.matched[index] === true;
      const isFlipped = snapshot.flipped.includes(index);
      const isCursor = snapshot.cursor.x === x && snapshot.cursor.y === y;
      const visible = isMatched || isFlipped;

      context.fillStyle = isMatched ? "#134e4a" : isFlipped ? "#1e293b" : "#111827";
      context.fillRect(cardX, cardY, card, card);

      if (visible) {
        context.fillStyle = isMatched
          ? "rgba(94, 234, 212, 0.55)"
          : (CARD_COLORS[value] ?? "#e6edf3");
        context.font = "bold 38px ui-monospace, monospace";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(String(value), cardX + card / 2, cardY + card / 2 + 2);
        context.textBaseline = "alphabetic";
      } else {
        context.fillStyle = "rgba(148, 163, 184, 0.35)";
        context.beginPath();
        context.arc(cardX + card / 2, cardY + card / 2, 9, 0, Math.PI * 2);
        context.fill();
      }

      if (isCursor) {
        context.strokeStyle = "#5eead4";
        context.lineWidth = 3;
        context.strokeRect(cardX + 2, cardY + 2, card - 4, card - 4);
      }
    }
  }

  context.fillStyle = "#e6edf3";
  context.font = "18px ui-monospace, monospace";
  context.fillText(`得分 ${snapshot.score}`, left, top - 16);
  context.textAlign = "right";
  context.fillStyle = "#8b98a9";
  context.fillText(
    `最高 ${meta.best} · 翻牌 ${snapshot.moves}`,
    left + board,
    top - 16,
  );
  context.textAlign = "center";
  context.fillStyle = "#8b98a9";
  context.font = "14px ui-monospace, monospace";
  context.fillText(
    snapshot.lockTimer > 0 ? "记住位置…" : "方向键移动 · 空格 / 手柄 A 翻牌",
    480,
    top + board + 26,
  );
  context.textAlign = "start";
}
