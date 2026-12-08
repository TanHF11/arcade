import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { openDatabase } from "./db.js";
import { ActivitiesService } from "./activities.js";
import { AuthService } from "./auth.js";
import { CloudSaveService } from "./cloudSave.js";
import { ChallengeService } from "./challenges.js";
import { ControllerService } from "./controller.js";
import { DanmakuService } from "./danmaku.js";
import { FriendsService } from "./friends.js";
import { GuildService } from "./guild.js";
import { ProgressService } from "./progress.js";
import { RateLimiter } from "./rateLimit.js";
import { RelayService } from "./relay.js";
import { ReplayService } from "./replay.js";
import { createApiServer } from "./server.js";
import { SeasonService } from "./season.js";
import { LeaderboardService } from "./service.js";
import { SettingsService } from "./settings.js";
import { ShopService } from "./shop.js";

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? "0.0.0.0";
const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dbPath = process.env.DB_PATH ?? resolve(packageRoot, "data", "arcade.db");
const allowedOrigins = (
  process.env.CORS_ORIGINS ??
  "http://localhost:5173,http://127.0.0.1:5173"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

if (dbPath !== ":memory:") {
  mkdirSync(dirname(dbPath), { recursive: true });
}

const db = openDatabase(dbPath);
const service = new LeaderboardService(db);
const auth = new AuthService(db);
const saves = new CloudSaveService(db);
const progress = new ProgressService(db);
const shop = new ShopService(db, progress);
const activities = new ActivitiesService(db, progress);
const settings = new SettingsService(db);
const season = new SeasonService(db, progress);
const replays = new ReplayService(db);
const friends = new FriendsService(db);
const guilds = new GuildService(db);
const danmaku = new DanmakuService(db);
const relayChallenges = new RelayService(db);
const controllers = new ControllerService();
const challenges = new ChallengeService(db);
const server = createApiServer({
  service,
  auth,
  saves,
  progress,
  shop,
  activities,
  settings,
  season,
  replays,
  friends,
  guilds,
  danmaku,
  relayChallenges,
  controllers,
  challenges,
  adminToken: process.env.ADMIN_TOKEN,
  allowedOrigins,
  rateLimiter: new RateLimiter(120, 60_000),
});

server.listen(port, host, () => {
  console.log(`arcade api listening on http://${host}:${port}`);
});

function shutdown(): void {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
