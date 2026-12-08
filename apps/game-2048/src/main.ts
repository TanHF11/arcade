import { startArcadeGame } from "@arcade/game-runtime";

import { Game2048, type Game2048Snapshot } from "./game";
import { render2048 } from "./render";
import "./styles.css";

startArcadeGame<Game2048Snapshot>({
  gameId: "2048",
  version: "0.1.0",
  canvas: { width: 960, height: 540 },
  create: (seed) => new Game2048(seed),
  render: render2048,
  status: (snapshot, best) =>
    `得分 ${snapshot.score} · 步数 ${snapshot.moves} · 最高 ${best}`,
});
