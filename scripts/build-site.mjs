import { execSync } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const rawBase = process.env.SITE_BASE ?? "/";
const base = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
const outDir = join(root, "dist-site");

const games = [
  { workspace: "@arcade/game-demo", dir: "apps/game-demo", slug: "neon-dodge" },
  { workspace: "@arcade/game-paddle", dir: "apps/game-paddle", slug: "paddle-duel" },
  { workspace: "@arcade/game-snake", dir: "apps/game-snake", slug: "snake" },
  { workspace: "@arcade/game-breakout", dir: "apps/game-breakout", slug: "breakout" },
];

function runNpm(args, env) {
  execSync(`npm ${args.join(" ")}`, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
}

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

runNpm(["run", "build", "-w", "@arcade/web"], {
  VITE_WEB_BASE: base,
  VITE_GAMES_BASE: base,
});

await cp(join(root, "apps/web/dist"), outDir, { recursive: true });

for (const game of games) {
  runNpm(["run", "build", "-w", game.workspace], {
    VITE_GAME_BASE: `${base}games/${game.slug}/`,
  });
  await cp(join(root, game.dir, "dist"), join(outDir, "games", game.slug), {
    recursive: true,
  });
}

console.log(`site built at ${outDir} (base ${base})`);
