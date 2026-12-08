import { startArcadeGame } from "@arcade/game-runtime";

import { MinesweeperGame, type MinesweeperSnapshot } from "./game";
import { renderMinesweeper } from "./render";
import "./styles.css";

startArcadeGame<MinesweeperSnapshot>({
  gameId: "minesweeper",
  version: "0.1.0",
  canvas: { width: 960, height: 540 },
  create: (seed) => new MinesweeperGame(seed),
  render: renderMinesweeper,
  status: (snapshot, best) =>
    `得分 ${snapshot.score} · 雷 ${snapshot.mines - snapshot.flags} · 最高 ${best}`,
});
