import { createGameShell } from "@arcade/game-runtime";
import "@arcade/game-runtime/shell.css";

import { SnakeGame } from "./game";

createGameShell({
  gameId: "snake",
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
  createSim: (seed) => new SnakeGame({ seed }),
  render: (context, snapshot, meta) => {
    const width = snapshot.cols * snapshot.cell;
    const height = snapshot.rows * snapshot.cell;
    const cell = snapshot.cell;

    context.fillStyle = "#0b0e14";
    context.fillRect(0, 0, width, height);

    context.strokeStyle = "rgba(94, 234, 212, 0.07)";
    context.lineWidth = 1;
    for (let x = 0; x <= snapshot.cols; x += 1) {
      context.beginPath();
      context.moveTo(x * cell, 0);
      context.lineTo(x * cell, height);
      context.stroke();
    }
    for (let y = 0; y <= snapshot.rows; y += 1) {
      context.beginPath();
      context.moveTo(0, y * cell);
      context.lineTo(width, y * cell);
      context.stroke();
    }

    if (snapshot.food.x >= 0) {
      context.fillStyle = "#facc15";
      context.beginPath();
      context.arc(
        (snapshot.food.x + 0.5) * cell,
        (snapshot.food.y + 0.5) * cell,
        cell * 0.32,
        0,
        Math.PI * 2,
      );
      context.fill();
    }

    snapshot.snake.forEach((segment, index) => {
      context.fillStyle = index === 0 ? "#5eead4" : "#2dd4bf";
      context.fillRect(segment.x * cell + 2, segment.y * cell + 2, cell - 4, cell - 4);
    });

    context.fillStyle = "#e6edf3";
    context.font = "20px ui-monospace, monospace";
    context.fillText(`得分 ${snapshot.score}`, 16, 34);
    context.fillText(`最佳 ${meta.best}`, 16, 60);

    if (snapshot.status === "over") {
      context.fillStyle = "rgba(8, 11, 16, 0.72)";
      context.fillRect(0, 0, width, height);
      context.textAlign = "center";
      context.fillStyle = "#f87171";
      context.font = "bold 56px ui-monospace, monospace";
      context.fillText("GAME OVER", width / 2, height / 2);
      context.fillStyle = "#e6edf3";
      context.font = "22px ui-monospace, monospace";
      context.fillText(
        `按 R 重新开始 · 本局 ${snapshot.score}`,
        width / 2,
        height / 2 + 48,
      );
      context.textAlign = "start";
    }
  },
});
