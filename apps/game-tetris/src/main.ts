import { startArcadeGame } from "@arcade/game-runtime";

import { TetrisGame, type TetrisSnapshot } from "./game";
import { renderTetris } from "./render";
import "./styles.css";

startArcadeGame<TetrisSnapshot>({
  gameId: "tetris",
  version: "0.1.0",
  canvas: { width: 960, height: 540 },
  create: (seed) => new TetrisGame(seed),
  render: renderTetris,
  status: (snapshot, best) =>
    `得分 ${snapshot.score} · 消行 ${snapshot.lines} · 等级 ${snapshot.level} · 最高 ${best}`,
});
