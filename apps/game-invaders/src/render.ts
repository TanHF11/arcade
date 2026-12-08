import type { ArcadeRenderMeta } from "@arcade/game-runtime";

import type { InvadersSnapshot } from "./game";

const ROW_COLORS = ["#5eead4", "#a78bfa", "#facc15", "#fb923c"];

export function renderInvaders(
  context: CanvasRenderingContext2D,
  snapshot: InvadersSnapshot,
  meta: ArcadeRenderMeta,
): void {
  context.fillStyle = "#05070f";
  context.fillRect(0, 0, snapshot.width, snapshot.height);

  for (let index = 0; index < 60; index += 1) {
    const x = (index * 137 + 31) % snapshot.width;
    const y = (index * 83 + 17) % 400;
    context.fillStyle =
      index % 5 === 0 ? "rgba(230, 237, 243, 0.7)" : "rgba(148, 163, 184, 0.35)";
    context.fillRect(x, y, 2, 2);
  }

  for (const invader of snapshot.invaders) {
    if (!invader.alive) {
      continue;
    }
    const color = ROW_COLORS[invader.row] ?? "#5eead4";
    context.fillStyle = color;
    context.fillRect(invader.x, invader.y + 4, invader.w, invader.h - 8);
    context.fillRect(invader.x + 6, invader.y, invader.w - 12, 6);
    context.fillStyle = "#05070f";
    context.fillRect(invader.x + 9, invader.y + 10, 5, 5);
    context.fillRect(invader.x + invader.w - 14, invader.y + 10, 5, 5);
  }

  context.fillStyle = "#e6edf3";
  context.fillRect(snapshot.playerX, snapshot.playerY, 38, 18);
  context.fillStyle = "#5eead4";
  context.fillRect(snapshot.playerX + 14, snapshot.playerY - 8, 10, 8);

  context.fillStyle = "#facc15";
  for (const bullet of snapshot.bullets) {
    context.fillRect(bullet.x - 2, bullet.y, 4, 10);
  }

  context.fillStyle = "#f87171";
  for (const bomb of snapshot.bombs) {
    context.beginPath();
    context.arc(bomb.x, bomb.y, 4, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = "#e6edf3";
  context.font = "18px ui-monospace, monospace";
  context.fillText(`得分 ${snapshot.score}`, 20, 32);
  context.fillText(`生命 ${"♥".repeat(Math.max(0, snapshot.lives))}`, 20, 58);
  context.textAlign = "right";
  context.fillStyle = "#8b98a9";
  context.fillText(`最高 ${meta.best}`, snapshot.width - 20, 32);
  context.textAlign = "start";
}
