import { startArcadeGame } from "@arcade/game-runtime";

import { AsteroidsGame, type AsteroidsSnapshot } from "./game";
import { renderAsteroids } from "./render";
import "./styles.css";

startArcadeGame<AsteroidsSnapshot>({
  gameId: "asteroids",
  version: "0.1.0",
  canvas: { width: 960, height: 540 },
  create: (seed) => new AsteroidsGame(seed),
  render: renderAsteroids,
  status: (snapshot, best) =>
    `得分 ${snapshot.score} · 第 ${snapshot.wave} 波 · 最高 ${best}`,
});
