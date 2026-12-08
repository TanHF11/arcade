import { startArcadeGame } from "@arcade/game-runtime";

import { Connect4Game, type Connect4Snapshot } from "./game";
import { renderConnect4 } from "./render";
import "./styles.css";

startArcadeGame<Connect4Snapshot>({
  gameId: "connect4",
  version: "0.1.0",
  canvas: { width: 960, height: 540 },
  create: (seed) => new Connect4Game(seed),
  render: renderConnect4,
  status: (snapshot, best) =>
    snapshot.status === "over"
      ? `得分 ${snapshot.score} · 最高 ${best}`
      : `步数 ${snapshot.moves} · 最高 ${best} · ${snapshot.turn === "player" ? "你的回合" : "AI 思考中"}`,
});
