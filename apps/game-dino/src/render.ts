import type { ArcadeRenderMeta } from "@arcade/game-runtime";

import type { DinoSnapshot } from "./game";

export function renderDino(
  context: CanvasRenderingContext2D,
  snapshot: DinoSnapshot,
  meta: ArcadeRenderMeta,
): void {
  const sky = context.createLinearGradient(0, 0, 0, snapshot.height);
  sky.addColorStop(0, "#101b2e");
  sky.addColorStop(0.7, "#0b1220");
  sky.addColorStop(1, "#080b11");
  context.fillStyle = sky;
  context.fillRect(0, 0, snapshot.width, snapshot.height);

  context.fillStyle = "rgba(148, 163, 184, 0.25)";
  for (let index = 0; index < 8; index += 1) {
    const offset = (snapshot.tick * (0.2 + index * 0.03)) % (snapshot.width + 200);
    const x = snapshot.width - offset + index * 140;
    context.beginPath();
    context.moveTo(x, snapshot.groundY);
    context.lineTo(x + 130, snapshot.groundY - 120 - index * 18);
    context.lineTo(x + 260, snapshot.groundY);
    context.fill();
  }

  context.fillStyle = "#1f2937";
  context.fillRect(0, snapshot.groundY, snapshot.width, snapshot.height - snapshot.groundY);
  context.strokeStyle = "#5eead4";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, snapshot.groundY);
  context.lineTo(snapshot.width, snapshot.groundY);
  context.stroke();

  for (const obstacle of snapshot.obstacles) {
    context.fillStyle = "#4ade80";
    context.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
    context.fillRect(obstacle.x + 6, obstacle.y - 8, 6, 10);
    context.fillRect(obstacle.x + obstacle.w - 12, obstacle.y - 5, 6, 8);
  }

  context.fillStyle = "#e6edf3";
  context.fillRect(snapshot.dinoX, snapshot.dinoY, snapshot.dinoW, snapshot.dinoH);
  context.fillRect(snapshot.dinoX - 8, snapshot.dinoY + 18, 10, 16);
  context.fillStyle = "#0b0e14";
  context.fillRect(snapshot.dinoX + 24, snapshot.dinoY + 10, 6, 6);
  context.fillStyle = "#facc15";
  context.fillRect(snapshot.dinoX - 12, snapshot.dinoY + 22, 8, 4);

  context.fillStyle = "#e6edf3";
  context.font = "18px ui-monospace, monospace";
  context.fillText(`得分 ${snapshot.score}`, 20, 32);
  context.textAlign = "right";
  context.fillStyle = "#8b98a9";
  context.fillText(
    `最高 ${meta.best} · 速度 ${snapshot.speed.toFixed(1)}`,
    snapshot.width - 20,
    32,
  );
  context.textAlign = "center";
  context.fillText(
    snapshot.onGround ? "空格 / ↑ 跳跃" : "空中",
    snapshot.width / 2,
    32,
  );
  context.textAlign = "start";
}
