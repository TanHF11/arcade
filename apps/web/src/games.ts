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
      "经典贪吃蛇。吃食物变长加分，撞墙或撞到自己结束；蛇越长速度越快。",
    tags: ["经典", "反应", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "1–3 分钟",
    orientation: "landscape",
    accent: "#4ade80",
    url: resolveGameUrl("snake", 5176),
    controls: [
      { action: "转向", keys: "WASD / 方向键 / 左摇杆 / 屏幕方向键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "sky-hop",
    title: "SKY HOP",
    description:
      "一键飞行。按跳跃穿过管道，每穿过一根 +10 分；撞到管道或地面就结束。",
    tags: ["街机", "反应", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "1–2 分钟",
    orientation: "landscape",
    accent: "#facc15",
    url: resolveGameUrl("sky-hop", 5177),
    controls: [
      { action: "跳跃", keys: "空格 / W / ↑ / 手柄 A / 屏幕跳键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "breakout",
    title: "BREAKOUT",
    description:
      "经典打砖块。移动挡板反弹小球，清空整面砖墙；漏球会损失生命。",
    tags: ["经典", "街机", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "1–3 分钟",
    orientation: "landscape",
    accent: "#5eead4",
    url: resolveGameUrl("breakout", 5178),
    controls: [
      { action: "移动挡板", keys: "← → / A D / 左摇杆 / 屏幕方向键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "2048",
    title: "2048",
    description:
      "滑动数字方块，相同数字合并翻倍。拼出 2048，或尽量刷高分。",
    tags: ["益智", "策略", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "2–5 分钟",
    orientation: "landscape",
    accent: "#fbbf24",
    url: resolveGameUrl("2048", 5179),
    controls: [
      { action: "滑动", keys: "方向键 / WASD / 左摇杆 / 屏幕方向键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "memory",
    title: "MEMORY",
    description:
      "翻开卡片记住位置，找出全部 8 对相同图案。步数越少分数越高。",
    tags: ["益智", "记忆", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "1–3 分钟",
    orientation: "landscape",
    accent: "#a78bfa",
    url: resolveGameUrl("memory", 5180),
    controls: [
      { action: "移动光标", keys: "方向键 / 左摇杆 / 屏幕方向键" },
      { action: "翻牌", keys: "空格 / 手柄 A / 屏幕翻牌键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "simon",
    title: "SIMON",
    description:
      "记住四色灯亮起的顺序并复现。每过一回合序列都会更长。",
    tags: ["休闲", "记忆", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "1–3 分钟",
    orientation: "landscape",
    accent: "#f472b6",
    url: resolveGameUrl("simon", 5181),
    controls: [
      { action: "复现序列", keys: "方向键 / 手柄方向键 / 屏幕方向键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "tetris",
    title: "TETRIS",
    description:
      "旋转与堆叠方块，填满一整行即可消除。每消除 10 行速度提升。",
    tags: ["经典", "益智", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "2–5 分钟",
    orientation: "landscape",
    accent: "#22d3ee",
    url: resolveGameUrl("tetris", 5182),
    controls: [
      { action: "移动 / 旋转", keys: "← → 移动 · ↑ 旋转 · ↓ 加速" },
      { action: "直落", keys: "空格 / 手柄 A / 屏幕直落键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "whack",
    title: "WHACK",
    description:
      "60 秒打地鼠。移动光标敲击冒头的地鼠，连续命中有额外加分。",
    tags: ["街机", "反应", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "1 分钟",
    orientation: "landscape",
    accent: "#fb923c",
    url: resolveGameUrl("whack", 5183),
    controls: [
      { action: "移动光标", keys: "方向键 / 左摇杆 / 屏幕方向键" },
      { action: "敲击", keys: "空格 / 手柄 A / 屏幕敲击键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "invaders",
    title: "SPACE INVADERS",
    description:
      "经典太空射击。左右移动飞船击落入侵者，别让它们靠近或炸弹命中你。",
    tags: ["经典", "射击", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "1–3 分钟",
    orientation: "landscape",
    accent: "#5eead4",
    url: resolveGameUrl("invaders", 5184),
    controls: [
      { action: "移动", keys: "← → / A D / 左摇杆 / 屏幕方向键" },
      { action: "射击", keys: "空格 / 手柄 A / 屏幕射击键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "asteroids",
    title: "ASTEROIDS",
    description:
      "旋转、推进、开火。击碎大陨石会分裂成小块，小心别撞上它们。",
    tags: ["经典", "射击", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "2–5 分钟",
    orientation: "landscape",
    accent: "#a78bfa",
    url: resolveGameUrl("asteroids", 5185),
    controls: [
      { action: "转向 / 推进", keys: "← → 转向 · ↑ 推进 / 左摇杆" },
      { action: "射击", keys: "空格 / 手柄 A / 屏幕射击键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "minesweeper",
    title: "MINESWEEPER",
    description:
      "9×9 扫雷。翻开安全格并用数字推理雷的位置，插旗标记，挖完全部安全格获胜。",
    tags: ["益智", "策略", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "2–5 分钟",
    orientation: "landscape",
    accent: "#60a5fa",
    url: resolveGameUrl("minesweeper", 5186),
    controls: [
      { action: "移动光标", keys: "方向键 / 左摇杆 / 屏幕方向键" },
      { action: "翻开", keys: "空格 / 手柄 A / 屏幕翻开键" },
      { action: "插旗", keys: "J / 手柄 B / 屏幕插旗键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "connect4",
    title: "CONNECT FOUR",
    description:
      "四子棋对战 AI。选择列落子，先连成横、竖或斜的四颗棋子获胜。",
    tags: ["策略", "棋类", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "2–5 分钟",
    orientation: "landscape",
    accent: "#f87171",
    url: resolveGameUrl("connect4", 5187),
    controls: [
      { action: "选择列", keys: "← → / A D / 左摇杆 / 屏幕方向键" },
      { action: "落子", keys: "空格 / 手柄 A / 屏幕落子键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
  {
    slug: "dino-run",
    title: "DINO RUN",
    description:
      "无尽跑酷。跳过迎面而来的仙人掌，速度会越来越快，跑得越远分越高。",
    tags: ["街机", "跑酷", "单人"],
    inputModes: ["keyboard", "gamepad", "touch"],
    players: 1,
    duration: "1–3 分钟",
    orientation: "landscape",
    accent: "#4ade80",
    url: resolveGameUrl("dino-run", 5188),
    controls: [
      { action: "跳跃", keys: "空格 / ↑ / 手柄 A / 屏幕跳跃键" },
      { action: "重新开始", keys: "R / 屏幕 R 键" },
    ],
  },
];

export function findGame(slug: string): GameMeta | undefined {
  return GAMES.find((game) => game.slug === slug);
}

/** 支持确定性回放的游戏（使用共享 startArcadeGame 运行时）。 */
export const REPLAY_GAME_IDS: ReadonlySet<string> = new Set([
  "breakout",
  "2048",
  "memory",
  "simon",
  "tetris",
  "whack",
  "invaders",
  "asteroids",
  "minesweeper",
  "connect4",
  "dino-run",
]);

export function supportsReplay(slug: string): boolean {
  return REPLAY_GAME_IDS.has(slug);
}
