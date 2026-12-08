import { startArcadeGame } from "@arcade/game-runtime";

import { MemoryGame, type MemorySnapshot } from "./game";
import { renderMemory } from "./render";
import "./styles.css";

startArcadeGame<MemorySnapshot>({
  gameId: "memory",
  version: "0.1.0",
  canvas: { width: 960, height: 540 },
  create: (seed) => new MemoryGame(seed),
  render: renderMemory,
  status: (snapshot, best) =>
    snapshot.lockTimer > 0
      ? `记住位置… · 得分 ${snapshot.score}`
      : `得分 ${snapshot.score} · 翻牌 ${snapshot.moves} · 最高 ${best}`,
});
