import { startArcadeGame } from "@arcade/game-runtime";

import { WhackGame, type WhackSnapshot } from "./game";
import { renderWhack } from "./render";
import "./styles.css";

startArcadeGame<WhackSnapshot>({
  gameId: "whack",
  version: "0.1.0",
  canvas: { width: 960, height: 540 },
  create: (seed) => new WhackGame(seed),
  render: renderWhack,
  status: (snapshot, best) =>
    `得分 ${snapshot.score} · 命中 ${snapshot.hits} · 连击 ${snapshot.combo} · 最高 ${best}`,
});
