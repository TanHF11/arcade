import type { ArcadeRenderMeta } from "@arcade/game-runtime";

import type { Connect4Snapshot } from "./game";

const COLS = 7;
const ROWS = 6;

export function renderConnect4(
  context: CanvasRenderingContext2D,
  snapshot: Connect4Snapshot,
  meta: ArcadeRenderMeta,
): void {
  context.fillStyle = "#0b0e14";
  context.fillRect(0, 0, 960, 540);

  const cell = 58;
  const gap = 8;
  const boardWidth = COLS * cell + (COLS - 1) * gap;
  const boardHeight = ROWS * cell + (ROWS - 1) * gap;
  const left = (960 - boardWidth) / 2;
  const top = (540 - boardHeight) / 2 + 16;

  context.fillStyle = "#1e3a8a";
  context.fillRect(left - 18, top - 18, boardWidth + 36, boardHeight + 36);

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const cx = left + x * (cell + gap) + cell / 2;
      const cy = top + y * (cell + gap) + cell / 2;
      const value = snapshot.board[y]?.[x] ?? 0;

      context.fillStyle = "#0b1220";
      context.beginPath();
      context.arc(cx, cy, cell / 2, 0, Math.PI * 2);
      context.fill();

      if (value !== 0) {
        context.fillStyle = value === 1 ? "#f87171" : "#facc15";
        context.beginPath();
        context.arc(cx, cy, cell / 2 - 5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  if (snapshot.status === "running" && snapshot.turn === "player") {
    const x = left + snapshot.cursor * (cell + gap) + cell / 2;
    context.fillStyle = "#5eead4";
    context.beginPath();
    context.moveTo(x - 10, top - 34);
    context.lineTo(x + 10, top - 34);
    context.lineTo(x, top - 20);
    context.closePath();
    context.fill();
  }

  context.fillStyle = "#e6edf3";
  context.font = "18px ui-monospace, monospace";
  context.fillText(`得分 ${snapshot.score}`, left, top - 30);
  context.textAlign = "right";
  context.fillStyle = "#8b98a9";
  context.fillText(
    `最高 ${meta.best} · 步数 ${snapshot.moves} · ${snapshot.turn === "player" ? "你的回合" : "AI 回合"}`,
    left + boardWidth,
    top - 30,
  );
  context.textAlign = "start";
}
