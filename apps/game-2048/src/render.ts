import type { ArcadeRenderMeta } from "@arcade/game-runtime";

import type { Game2048Snapshot } from "./game";

const TILE_COLORS: Record<number, string> = {
  0: "rgba(30, 41, 59, 0.55)",
  2: "#334155",
  4: "#3f4f67",
  8: "#f59e0b",
  16: "#f97316",
  32: "#ef4444",
  64: "#dc2626",
  128: "#eab308",
  256: "#eab308",
  512: "#facc15",
  1024: "#fde047",
  2048: "#5eead4",
};

export function render2048(
  context: CanvasRenderingContext2D,
  snapshot: Game2048Snapshot,
  meta: ArcadeRenderMeta,
): void {
  context.fillStyle = "#0b0e14";
  context.fillRect(0, 0, 960, 540);

  const cell = 100;
  const gap = 10;
  const boardSize = cell * 4 + gap * 5;
  const left = (960 - boardSize) / 2;
  const top = (540 - boardSize) / 2 + 18;

  context.fillStyle = "#111827";
  context.fillRect(left, top, boardSize, boardSize);

  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < 4; x += 1) {
      const value = snapshot.grid[y]?.[x] ?? 0;
      const tileX = left + gap + x * (cell + gap);
      const tileY = top + gap + y * (cell + gap);

      context.fillStyle = TILE_COLORS[value] ?? "#5eead4";
      context.fillRect(tileX, tileY, cell, cell);

      if (value > 0) {
        context.fillStyle = value <= 4 ? "#cbd5e1" : "#0b0e14";
        context.font = `bold ${value >= 1024 ? 30 : value >= 128 ? 38 : 46}px ui-monospace, monospace`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(String(value), tileX + cell / 2, tileY + cell / 2 + 2);
        context.textBaseline = "alphabetic";
        context.textAlign = "start";
      }
    }
  }

  context.fillStyle = "#e6edf3";
  context.font = "18px ui-monospace, monospace";
  context.fillText(`得分 ${snapshot.score}`, left, top - 18);
  context.textAlign = "right";
  context.fillStyle = "#8b98a9";
  context.fillText(
    `最高 ${meta.best} · 步数 ${snapshot.moves}`,
    left + boardSize,
    top - 18,
  );
  context.textAlign = "start";
}
