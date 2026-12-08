import type { ArcadeRenderMeta } from "@arcade/game-runtime";

import type { BreakoutSnapshot } from "./game";

export function renderBreakout(
  context: CanvasRenderingContext2D,
  snapshot: BreakoutSnapshot,
  meta: ArcadeRenderMeta,
): void {
  const { width, height } = snapshot;

  context.fillStyle = "#0b0e14";
  context.fillRect(0, 0, width, height);

  context.strokeStyle = "rgba(94, 234, 212, 0.05)";
  context.lineWidth = 1;
  for (let x = 0; x <= width; x += 40) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
  for (let y = 0; y <= height; y += 40) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  for (const brick of snapshot.bricks) {
    if (!brick.alive) {
      continue;
    }
    context.fillStyle = `hsl(${brick.hue} 82% 60%)`;
    context.fillRect(brick.x, brick.y, brick.w, brick.h);
    context.fillStyle = "rgba(255, 255, 255, 0.18)";
    context.fillRect(brick.x, brick.y, brick.w, 4);
  }

  context.fillStyle = "#5eead4";
  context.shadowColor = "#5eead4";
  context.shadowBlur = 16;
  context.fillRect(snapshot.paddle.x, snapshot.paddle.y, snapshot.paddle.w, snapshot.paddle.h);
  context.shadowBlur = 0;

  context.fillStyle = "#f8fafc";
  context.shadowColor = "#f8fafc";
  context.shadowBlur = 14;
  context.beginPath();
  context.arc(snapshot.ball.x, snapshot.ball.y, snapshot.ball.r, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;

  context.fillStyle = "#e6edf3";
  context.font = "18px ui-monospace, monospace";
  context.fillText(`得分 ${snapshot.score}`, 18, 30);
  context.fillText(`生命 ${"●".repeat(snapshot.lives)}`, 18, 56);
  context.textAlign = "right";
  context.fillStyle = "#8b98a9";
  context.fillText(`最高 ${meta.best} · 砖块 ${snapshot.bricksLeft}`, width - 18, 30);
  context.textAlign = "start";
}
