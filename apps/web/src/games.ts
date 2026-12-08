import type { InputMode } from "@arcade/shared";

const gamesBase = import.meta.env.VITE_GAMES_BASE;
const normalizedBase =
  gamesBase === undefined
    ? null
    : gamesBase.endsWith("/")
      ? gamesBase
      : `${gamesBase}/`;

function resolveGameUrl(slug: string, devPort: number): string {
  if (normalizedBase !== null) {
    return `${normalizedBase}games/${slug}/`;
  }
  if (!import.meta.env.DEV) {
    return `/games/${slug}/`;
  }
  // 手机通过局域网 IP 访问时，localhost 会指向手机自身，必须用当前 hostname。
  const host =
    typeof window === "undefined" ? "localhost" : window.location.hostname;
  return `http://${host}:${devPort}`;
}

export interface GameControl {
  action: string;
  keys: string;
}

export interface GameMeta {
  slug: string;
  title: string;
  description: string;
  tags: string[];
  inputModes: InputMode[];
  players: number;
  duration: string;
  /** 画面方向；进入游戏时会尝试全屏并锁定该方向。 */
  orientation: "landscape" | "portrait";
  accent: string;
  url: string;
  controls: GameControl[];
}

export const INPUT_MODE_LABEL: Record<InputMode, string> = {
  keyboard: "键盘",
  mouse: "鼠标",
  touch: "触屏",
  gamepad: "手柄",
};

export const GAMES: GameMeta[] = [
  {
    slug: "neon-dodge",
    title: "NEON DODGE",
    description:
      "在霓虹网格里闪避红块、收集金币。速度会越来越快，活下来就是胜利。",
    tags: ["街机", "反应", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "1–3 分钟",
    orientation: "landscape",
    accent: "#5eead4",
    url: resolveGameUrl("neon-dodge", 5174),
    controls: [
      { action: "移动", keys: "WASD / 方向键 / 左摇杆 / 屏幕方向键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "paddle-duel",
    title: "PADDLE DUEL",
    description:
      "经典 1v1 乒乓，对阵会预判的 AI。先拿 5 分获胜，每击中一次球都会加分。",
    tags: ["体育", "反应", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "1–2 分钟",
    orientation: "landscape",
    accent: "#a78bfa",
    url: resolveGameUrl("paddle-duel", 5175),
    controls: [
      { action: "移动球拍", keys: "W / S、↑ / ↓、左摇杆 / 屏幕按钮" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "snake",
    title: "SNAKE",
    description:
      "经典贪吃蛇：吃金币变长，撞墙或撞到自己结束。每吃一个 +10 分。",
    tags: ["经典", "反应", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "2–5 分钟",
    orientation: "landscape",
    accent: "#4ade80",
    url: resolveGameUrl("snake", 5176),
    controls: [
      { action: "转向", keys: "WASD / 方向键 / 左摇杆 / 屏幕方向键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "breakout",
    title: "BREAKOUT",
    description:
      "左右移动挡板把球弹回去，击碎全部砖块获胜。掉球 3 次结束，每块砖 +50 分。",
    tags: ["街机", "反应", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "2–4 分钟",
    orientation: "landscape",
    accent: "#f472b6",
    url: resolveGameUrl("breakout", 5177),
    controls: [
      { action: "移动挡板", keys: "A / D、← / →、左摇杆 / 屏幕按钮" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
];

export function findGame(slug: string): GameMeta | undefined {
  return GAMES.find((game) => game.slug === slug);
}
