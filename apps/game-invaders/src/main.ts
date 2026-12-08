import { startArcadeGame } from "@arcade/game-runtime";

import { InvadersGame, type InvadersSnapshot } from "./game";
import { renderInvaders } from "./render";
import "./styles.css";

startArcadeGame<InvadersSnapshot>({
  gameId: "invaders",
  version: "0.1.0",
  canvas: { width: 960, height: 540 },
  create: (seed) => new InvadersGame(seed),
  render: renderInvaders,
  status: (snapshot, best) =>
    `得分 ${snapshot.score} · 生命 ${snapshot.lives} · 最高 ${best}`,
});
