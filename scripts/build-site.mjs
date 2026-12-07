import { execSync } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const rawBase = process.env.SITE_BASE ?? "/";
const base = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
const gamePath = `${base}games/neon-dodge/`;
const outDir = join(root, "dist-site");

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
  VITE_DEMO_GAME_URL: gamePath,
});

runNpm(["run", "build", "-w", "@arcade/game-demo"], {
  VITE_GAME_BASE: gamePath,
});

await cp(join(root, "apps/web/dist"), outDir, { recursive: true });
await cp(join(root, "apps/game-demo/dist"), join(outDir, "games/neon-dodge"), {
  recursive: true,
});

console.log(`site built at ${outDir} (base ${base})`);
