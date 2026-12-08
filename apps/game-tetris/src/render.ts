import type { ArcadeRenderMeta } from "@arcade/game-runtime";

import type { TetrisSnapshot } from "./game";

const COLORS: Record<number, string> = {
  1: "#22d3ee",
  2: "#facc15",
  3: "#a78bfa",
  4: "#4ade80",
  5: "#f87171",
  6: "#60a5fa",
  7: "#fb923c",
};

export function renderTetris(
  context: CanvasRenderingContext2D,
  snapshot: TetrisSnapshot,
  meta: ArcadeRenderMeta,
): void {
  context.fillStyle = "#0b0e14";
  context.fillRect(0, 0, 960, 540);

  const cell = 24;
  const boardWidth = 10 * cell;
  const boardHeight = 20 * cell;
  const left = (960 - boardWidth) / 2;
  const top = (540 - boardHeight) / 2;

  context.fillStyle = "#0f172a";
  context.fillRect(left, top, boardWidth, boardHeight);

  context.strokeStyle = "rgba(148, 163, 184, 0.09)";
  context.lineWidth = 1;
  for (let x = 0; x <= 10; x += 1) {
    context.beginPath();
    context.moveTo(left + x * cell, top);
    context.lineTo(left + x * cell, top + boardHeight);
    context.stroke();
  }
  for (let y = 0; y <= 20; y += 1) {
    context.beginPath();
    context.moveTo(left, top + y * cell);
    context.lineTo(left + boardWidth, top + y * cell);
    context.stroke();
  }

  for (let y = 0; y < 20; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      const value = snapshot.board[y]?.[x] ?? 0;
      if (value === 0) {
        continue;
      }
      context.fillStyle = COLORS[value] ?? "#94a3b8";
      context.fillRect(left + x * cell + 1, top + y * cell + 1, cell - 2, cell - 2);
    }
  }

  for (const ghost of snapshot.ghost) {
    if (ghost.y < 0) {
      continue;
    }
    context.strokeStyle = "rgba(148, 163, 184, 0.34)";
    context.lineWidth = 2;
    context.strokeRect(
      left + ghost.x * cell + 2,
      top + ghost.y * cell + 2,
      cell - 4,
      cell - 4,
    );
  }

  for (const block of snapshot.active) {
    if (block.y < 0) {
      continue;
    }
    context.fillStyle = COLORS[block.type] ?? "#94a3b8";
    context.fillRect(
      left + block.x * cell + 1,
      top + block.y * cell + 1,
      cell - 2,
      cell - 2,
    );
    context.fillStyle = "rgba(255, 255, 255, 0.22)";
    context.fillRect(left + block.x * cell + 1, top + block.y * cell + 1, cell - 2, 4);
  }

  context.fillStyle = "#e6edf3";
  context.font = "18px ui-monospace, monospace";
  context.fillText(`得分 ${snapshot.score}`, 24, 40);
  context.fillStyle = "#8b98a9";
  context.fillText(`最高 ${meta.best}`, 24, 68);
  context.fillText(`消行 ${snapshot.lines}`, 24, 96);
  context.fillText(`等级 ${snapshot.level}`, 24, 124);

  context.fillStyle = "#e6edf3";
  context.font = "16px ui-monospace, monospace";
  context.fillText("下一个", left + boardWidth + 40, top + 10);
  drawPreview(context, snapshot.nextType, left + boardWidth + 40, top + 34);
}

function drawPreview(
  context: CanvasRenderingContext2D,
  type: number,
  x: number,
  y: number,
): void {
  const patterns: Record<number, number[][]> = {
    1: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    2: [[1, 1, 0, 0], [1, 1, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    3: [[0, 1, 0, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    4: [[0, 1, 1, 0], [1, 1, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    5: [[1, 1, 0, 0], [0, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    6: [[1, 0, 0, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    7: [[0, 0, 1, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
  };
  const matrix = patterns[type] ?? [];
  const cell = 18;

  for (let row = 0; row < matrix.length; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      if (matrix[row]?.[col] === 1) {
        context.fillStyle = COLORS[type] ?? "#94a3b8";
        context.fillRect(x + col * cell, y + row * cell, cell - 2, cell - 2);
      }
    }
  }
}
