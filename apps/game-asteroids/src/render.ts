import type { ArcadeRenderMeta } from "@arcade/game-runtime";

import type { AsteroidsSnapshot } from "./game";

export function renderAsteroids(
  context: CanvasRenderingContext2D,
  snapshot: AsteroidsSnapshot,
  meta: ArcadeRenderMeta,
): void {
  context.fillStyle = "#05070f";
  context.fillRect(0, 0, snapshot.width, snapshot.height);

  for (let index = 0; index < 90; index += 1) {
    const x = (index * 149 + 41) % snapshot.width;
    const y = (index * 97 + 13) % snapshot.height;
    context.fillStyle =
      index % 7 === 0 ? "rgba(230, 237, 243, 0.8)" : "rgba(148, 163, 184, 0.32)";
    context.fillRect(x, y, 2, 2);
  }

  for (const asteroid of snapshot.asteroids) {
    context.strokeStyle = "#94a3b8";
    context.lineWidth = 2;
    context.beginPath();
    const sides = 8;
    for (let index = 0; index < sides; index += 1) {
      const angle = (index / sides) * Math.PI * 2;
      const wobble = 0.82 + ((index * 7 + asteroid.size * 13) % 10) / 40;
      const x = asteroid.x + Math.cos(angle) * asteroid.radius * wobble;
      const y = asteroid.y + Math.sin(angle) * asteroid.radius * wobble;
      if (index === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    }
    context.closePath();
    context.stroke();
  }

  context.fillStyle = "#facc15";
  for (const bullet of snapshot.bullets) {
    context.beginPath();
    context.arc(bullet.x, bullet.y, 3, 0, Math.PI * 2);
    context.fill();
  }

  if (snapshot.invulnerable === 0 || snapshot.tick % 8 < 4) {
    context.save();
    context.translate(snapshot.ship.x, snapshot.ship.y);
    context.rotate(snapshot.ship.angle);
    context.strokeStyle = "#5eead4";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(18, 0);
    context.lineTo(-12, -10);
    context.lineTo(-8, 0);
    context.lineTo(-12, 10);
    context.closePath();
    context.stroke();
    context.restore();
  }

  context.fillStyle = "#e6edf3";
  context.font = "18px ui-monospace, monospace";
  context.fillText(`得分 ${snapshot.score}`, 20, 32);
  context.fillText(`生命 ${"♥".repeat(Math.max(0, snapshot.lives))}`, 20, 58);
  context.textAlign = "right";
  context.fillStyle = "#8b98a9";
  context.fillText(`最高 ${meta.best} · 第 ${snapshot.wave} 波`, snapshot.width - 20, 32);
  context.textAlign = "start";
}
