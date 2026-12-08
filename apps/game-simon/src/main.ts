import { startArcadeGame } from "@arcade/game-runtime";

import { SimonGame, type SimonSnapshot } from "./game";
import { renderSimon } from "./render";
import "./styles.css";

startArcadeGame<SimonSnapshot>({
  gameId: "simon",
  version: "0.1.0",
  canvas: { width: 960, height: 540 },
  create: (seed) => new SimonGame(seed),
  render: renderSimon,
  status: (snapshot, best) =>
    snapshot.phase === "showing"
      ? `看清楚序列… · 回合 ${snapshot.round} · 最高 ${best}`
      : `复现 ${snapshot.expected}/${snapshot.sequence.length} · 得分 ${snapshot.score} · 最高 ${best}`,
});
