import { startArcadeGame } from "@arcade/game-runtime";

import { DinoGame, type DinoSnapshot } from "./game";
import { renderDino } from "./render";
import "./styles.css";

startArcadeGame<DinoSnapshot>({
  gameId: "dino-run",
  version: "0.1.0",
  canvas: { width: 960, height: 540 },
  create: (seed) => new DinoGame(seed),
  render: renderDino,
  status: (snapshot, best) =>
    `得分 ${snapshot.score} · 速度 ${snapshot.speed.toFixed(1)} · 最高 ${best}`,
});
