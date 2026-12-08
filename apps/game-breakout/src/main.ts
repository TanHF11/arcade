import { startArcadeGame } from "@arcade/game-runtime";

import { BreakoutGame, type BreakoutSnapshot } from "./game";
import { renderBreakout } from "./render";
import "./styles.css";

startArcadeGame<BreakoutSnapshot>({
  gameId: "breakout",
  version: "0.1.0",
  canvas: { width: 960, height: 540 },
  create: (seed) => new BreakoutGame(seed),
  render: renderBreakout,
  status: (snapshot, best) =>
    `得分 ${snapshot.score} · 生命 ${snapshot.lives} · 最高 ${best} · 砖块 ${snapshot.bricksLeft}`,
});
