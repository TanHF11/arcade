import { createGameShell } from "@arcade/game-runtime";
import "@arcade/game-runtime/shell.css";

import { BreakoutGame } from "./game";

const ROW_COLORS = ["#f87171", "#fb923c", "#facc15", "#4ade80", "#5eead4"];

createGameShell({
  gameId: "breakout",
  capabilities: {
    version: "0.1.0",
    engine: "custom",
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    supportsPause: true,
    supportsSave: true,
    supportsReplay: false,
    deterministic: true,
    canvas: { width: 960, height: 540, aspect: "16:9" },
  },
  createSim: (seed) => new BreakoutGame({ seed }),
  render: (context, snapshot, meta) => {
    const { width, height } = snapshot;

    context.fillStyle = "#0b0e14";
    context.fillRect(0, 0, width, height);

    for (const brick of snapshot.bricks) {
      if (!brick.alive) {
        continue;
      }
      context.fillStyle = ROW_COLORS[brick.row] ?? "#5eead4";
      context.fillRect(brick.x, brick.y, brick.w, brick.h);
    }

    context.fillStyle = "#5eead4";
    context.fillRect(
      snapshot.paddle.x,
      snapshot.paddle.y,
      snapshot.paddle.w,
      snapshot.paddle.h,
    );

    context.fillStyle = "#e6edf3";
    context.beginPath();
    context.arc(snapshot.ball.x, snapshot.ball.y, snapshot.ball.r, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#e6edf3";
    context.font = "20px ui-monospace, monospace";
    context.fillText(`得分 ${snapshot.score}`, 16, 34);
    context.fillText(`最佳 ${meta.best}`, 16, 60);
    context.fillText(`球 ${snapshot.lives}`, width - 100, 34);

    if (snapshot.status !== "running") {
      context.fillStyle = "rgba(8, 11, 16, 0.72)";
      context.fillRect(0, 0, width, height);

      context.textAlign = "center";
      context.fillStyle = snapshot.status === "won" ? "#5eead4" : "#f87171";
      context.font = "bold 56px ui-monospace, monospace";
      context.fillText(
        snapshot.status === "won" ? "YOU WIN" : "GAME OVER",
        width / 2,
        height / 2,
      );

      context.fillStyle = "#e6edf3";
      context.font = "22px ui-monospace, monospace";
      context.fillText(
        `按 R 重新开始 · 得分 ${snapshot.score}`,
        width / 2,
        height / 2 + 48,
      );
      context.textAlign = "start";
    }
  },
});
