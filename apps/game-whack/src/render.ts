import type { ArcadeRenderMeta } from "@arcade/game-runtime";

import type { WhackSnapshot } from "./game";

const SIZE = 3;

export function renderWhack(
  context: CanvasRenderingContext2D,
  snapshot: WhackSnapshot,
  meta: ArcadeRenderMeta,
): void {
  context.fillStyle = "#0b0e14";
  context.fillRect(0, 0, 960, 540);

  const hole = 132;
  const gap = 16;
  const board = SIZE * hole + (SIZE + 1) * gap;
  const left = (960 - board) / 2;
  const top = 50;
  const active = new Set(snapshot.moles.map((mole) => mole.cell));

  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const index = y * SIZE + x;
      const holeX = left + gap + x * (hole + gap);
      const holeY = top + gap + y * (hole + gap);

      context.fillStyle = "#1f2937";
      context.beginPath();
      context.ellipse(
        holeX + hole / 2,
        holeY + hole / 2 + 12,
        hole / 2,
        hole / 2 - 12,
        0,
        0,
        Math.PI * 2,
      );
      context.fill();

      context.fillStyle = "#0f172a";
      context.beginPath();
      context.ellipse(
        holeX + hole / 2,
        holeY + hole / 2 + 12,
        hole / 2 - 12,
        hole / 2 - 24,
        0,
        0,
        Math.PI * 2,
      );
      context.fill();

      if (active.has(index)) {
        const mole = snapshot.moles.find((item) => item.cell === index);
        const fraction = mole === undefined ? 1 : Math.max(0, mole.ttl / 72);
        context.fillStyle = "#fb923c";
        context.beginPath();
        context.arc(
          holeX + hole / 2,
          holeY + hole / 2 + 8,
          34 * (0.6 + fraction * 0.4),
          0,
          Math.PI * 2,
        );
        context.fill();

        context.fillStyle = "#7c2d12";
        context.beginPath();
        context.arc(holeX + hole / 2 - 10, holeY + hole / 2 + 2, 4, 0, Math.PI * 2);
        context.arc(holeX + hole / 2 + 10, holeY + hole / 2 + 2, 4, 0, Math.PI * 2);
        context.fill();
      }

      if (snapshot.cursor === index) {
        context.strokeStyle = "#5eead4";
        context.lineWidth = 4;
        context.strokeRect(holeX + 4, holeY + 4, hole - 8, hole - 8);
      }
    }
  }

  const barWidth = 480;
  const progress = Math.max(0, 1 - snapshot.tick / snapshot.durationTicks);
  context.fillStyle = "rgba(148, 163, 184, 0.18)";
  context.fillRect(240, 24, barWidth, 10);
  context.fillStyle = progress > 0.25 ? "#5eead4" : "#f87171";
  context.fillRect(240, 24, barWidth * progress, 10);

  context.fillStyle = "#e6edf3";
  context.font = "18px ui-monospace, monospace";
  context.fillText(`得分 ${snapshot.score}`, 24, 40);
  context.fillStyle = "#8b98a9";
  context.fillText(`最高 ${meta.best}`, 24, 68);
  context.textAlign = "right";
  context.fillStyle = "#8b98a9";
  context.fillText(
    `命中 ${snapshot.hits} · 失误 ${snapshot.misses} · 连击 ${snapshot.combo}`,
    936,
    40,
  );
  context.textAlign = "center";
  context.fillText(
    "方向键移动 · 空格 / 手柄 A 敲击",
    480,
    top + board + 18,
  );
  context.textAlign = "start";
}
