import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import { openDatabase } from "./db.js";
import { RateLimiter } from "./rateLimit.js";
import { createApiServer } from "./server.js";
import { LeaderboardService } from "./service.js";

const port = Number(process.env.PORT ?? 8787);
const dbPath = process.env.DB_PATH ?? "apps/api/data/arcade.db";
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
const server = createApiServer({
  service,
  allowedOrigins,
  rateLimiter: new RateLimiter(120, 60_000),
});

server.listen(port, () => {
  console.log(`arcade api listening on http://localhost:${port}`);
});

function shutdown(): void {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
