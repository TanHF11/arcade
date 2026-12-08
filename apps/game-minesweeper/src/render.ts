import type { ArcadeRenderMeta } from "@arcade/game-runtime";

import type { MinesweeperSnapshot } from "./game";

const NUMBER_COLORS = [
  "",
  "#60a5fa",
  "#4ade80",
  "#facc15",
  "#fb923c",
  "#f87171",
  "#f472b6",
  "#a78bfa",
  "#e6edf3",
];

export function renderMinesweeper(
  context: CanvasRenderingContext2D,
  snapshot: MinesweeperSnapshot,
  meta: ArcadeRenderMeta,
): void {
  const size = snapshot.size;
  const cell = 46;
  const gap = 2;
  const board = size * cell + (size - 1) * gap;
  const left = (960 - board) / 2;
  const top = (540 - board) / 2 + 16;

  context.fillStyle = "#0b0e14";
  context.fillRect(0, 0, 960, 540);

  for (let index = 0; index < size * size; index += 1) {
    const x = left + (index % size) * (cell + gap);
    const y = top + Math.floor(index / size) * (cell + gap);
    const revealed = snapshot.revealed[index] === true;
    const flagged = snapshot.flagged[index] === true;
    const value = snapshot.values[index] ?? 0;

    context.fillStyle = revealed ? "#1e293b" : "#263449";
    context.fillRect(x, y, cell, cell);

    if (snapshot.cursor === index) {
      context.strokeStyle = "#5eead4";
      context.lineWidth = 3;
      context.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
    }

    context.textAlign = "center";
    context.textBaseline = "middle";
    if (revealed && value === -1) {
      context.fillStyle = "#f87171";
      context.font = "22px ui-monospace, monospace";
      context.fillText("✹", x + cell / 2, y + cell / 2 + 1);
    } else if (revealed && value > 0) {
      context.fillStyle = NUMBER_COLORS[value] ?? "#e6edf3";
      context.font = "bold 20px ui-monospace, monospace";
      context.fillText(String(value), x + cell / 2, y + cell / 2 + 1);
    } else if (!revealed && flagged) {
      context.fillStyle = "#f87171";
      context.font = "20px ui-monospace, monospace";
      context.fillText("⚑", x + cell / 2, y + cell / 2 + 1);
    } else if (!revealed) {
      context.fillStyle = "rgba(148, 163, 184, 0.18)";
      context.fillRect(x + 6, y + 6, cell - 12, cell - 12);
    }
    context.textBaseline = "alphabetic";
    context.textAlign = "start";
  }

  context.fillStyle = "#e6edf3";
  context.font = "18px ui-monospace, monospace";
  context.fillText(`得分 ${snapshot.score}`, left, top - 18);
  context.textAlign = "right";
  context.fillStyle = "#8b98a9";
  context.fillText(
    `最高 ${meta.best} · 雷 ${snapshot.mines - snapshot.flags}/${snapshot.mines} · ${Math.floor(snapshot.tick / 60)}s`,
    left + board,
    top - 18,
  );
  context.textAlign = "center";
  context.fillStyle = "#8b98a9";
  context.font = "13px ui-monospace, monospace";
  context.fillText("方向键移动 · 空格翻开 · J / 手柄 B 插旗", 480, top + board + 22);
  context.textAlign = "start";
}
