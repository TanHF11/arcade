import type { ArcadeRenderMeta } from "@arcade/game-runtime";

import type { SimonSnapshot } from "./game";

const COLORS = ["#5eead4", "#facc15", "#f472b6", "#a78bfa"];
const LABELS = ["↑", "→", "↓", "←"];

export function renderSimon(
  context: CanvasRenderingContext2D,
  snapshot: SimonSnapshot,
  meta: ArcadeRenderMeta,
): void {
  context.fillStyle = "#0b0e14";
  context.fillRect(0, 0, 960, 540);

  const pad = 280;
  const height = 170;
  const gap = 20;
  const left = (960 - (pad * 2 + gap)) / 2;
  const top = 110;

  for (let index = 0; index < 4; index += 1) {
    const x = left + (index % 2) * (pad + gap);
    const y = top + Math.floor(index / 2) * (height + gap);
    const active = snapshot.activePad === index;
    const color = COLORS[index] ?? "#5eead4";

    context.fillStyle = active ? color : "rgba(30, 41, 59, 0.9)";
    context.fillRect(x, y, pad, height);

    context.strokeStyle = active ? "#f8fafc" : "rgba(148, 163, 184, 0.22)";
    context.lineWidth = active ? 4 : 2;
    context.strokeRect(x, y, pad, height);

    context.fillStyle = active ? "#0b0e14" : color;
    context.font = "bold 52px ui-monospace, monospace";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(LABELS[index] ?? "", x + pad / 2, y + height / 2);
    context.textBaseline = "alphabetic";
    context.textAlign = "start";
  }

  context.textAlign = "center";
  context.fillStyle = "#e6edf3";
  context.font = "22px ui-monospace, monospace";
  context.fillText(
    snapshot.phase === "showing" ? "看清楚序列…" : "复现序列",
    480,
    top - 26,
  );
  context.fillStyle = "#8b98a9";
  context.font = "15px ui-monospace, monospace";
  context.fillText(
    snapshot.phase === "showing"
      ? `第 ${snapshot.round} 回合`
      : `进度 ${snapshot.expected}/${snapshot.sequence.length}`,
    480,
    top + height * 2 + gap + 34,
  );
  context.textAlign = "start";

  context.fillStyle = "#e6edf3";
  context.font = "18px ui-monospace, monospace";
  context.fillText(`得分 ${snapshot.score}`, 24, 34);
  context.textAlign = "right";
  context.fillStyle = "#8b98a9";
  context.fillText(`最高 ${meta.best} · 回合 ${snapshot.round}`, 936, 34);
  context.textAlign = "start";
}
