import { readFile, readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import { gzipSync } from "node:zlib";

const root = process.cwd();
const KB = 1024;

const budgets = {
  webInitialGzip: 120 * KB,
  webTotalGzip: 250 * KB,
  gameTotalGzip: 60 * KB,
  maxFileRaw: 500 * KB,
};

const failures = [];
const rows = [];

function format(bytes) {
  return `${(bytes / KB).toFixed(1)} KB`;
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const files = [];

  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }

  return files;
}

async function gzipSize(file) {
  return gzipSync(await readFile(file)).length;
}

async function checkMaxFile(files) {
  for (const file of files) {
    const info = await stat(file);
    if (info.size > budgets.maxFileRaw) {
      failures.push(
        `${relative(root, file)} is ${format(info.size)} raw (max ${format(budgets.maxFileRaw)})`,
      );
    }
  }
}

// ── 主站：初始加载体积（entry + 静态 import 闭包） ──
const webDist = join(root, "apps/web/dist");
const manifestPath = join(webDist, ".vite/manifest.json");
let manifest = null;

try {
  manifest = JSON.parse(await readFile(manifestPath, "utf8"));
} catch {
  failures.push(`missing web manifest: ${relative(root, manifestPath)}`);
}

if (manifest !== null) {
  const entryKey = Object.keys(manifest).find((key) => manifest[key].isEntry === true);

  if (entryKey === undefined) {
    failures.push("web manifest has no entry chunk");
  } else {
    const initial = new Set();
    const visit = (key) => {
      if (initial.has(key) || manifest[key] === undefined) {
        return;
      }
      initial.add(key);
      for (const dependency of manifest[key].imports ?? []) {
        visit(dependency);
      }
    };
    visit(entryKey);

    const files = new Set();
    for (const key of initial) {
      const chunk = manifest[key];
      files.add(join(webDist, chunk.file));
      for (const css of chunk.css ?? []) {
        files.add(join(webDist, css));
      }
    }

    let initialGzip = 0;
    for (const file of files) {
      initialGzip += await gzipSize(file);
    }

    rows.push(
      `web initial: ${format(initialGzip)} (budget ${format(budgets.webInitialGzip)})`,
    );
    if (initialGzip > budgets.webInitialGzip) {
      failures.push("web initial bundle exceeds budget");
    }
  }
}

// ── 主站：全部产物 ──
const webFiles = await walk(webDist);
await checkMaxFile(webFiles);

let webTotal = 0;
for (const file of webFiles) {
  if (/\.(js|css)$/.test(file)) {
    webTotal += await gzipSize(file);
  }
}
rows.push(`web total: ${format(webTotal)} (budget ${format(budgets.webTotalGzip)})`);
if (webTotal > budgets.webTotalGzip) {
  failures.push("web total assets exceed budget");
}

// ── 各游戏 ──
const appDirs = await readdir(join(root, "apps"), { withFileTypes: true });
for (const entry of appDirs) {
  if (!entry.isDirectory() || !entry.name.startsWith("game-")) {
    continue;
  }

  const dist = join(root, "apps", entry.name, "dist");
  const files = await walk(dist);
  if (files.length === 0) {
    continue;
  }

  await checkMaxFile(files);

  let total = 0;
  for (const file of files) {
    if (/\.(js|css)$/.test(file)) {
      total += await gzipSize(file);
    }
  }

  rows.push(`${entry.name}: ${format(total)} gzip (budget ${format(budgets.gameTotalGzip)})`);
  if (total > budgets.gameTotalGzip) {
    failures.push(`${entry.name} exceeds game budget`);
  }
}

console.log(rows.join("\n"));

if (failures.length > 0) {
  console.error("\nSize budget failures:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("\nSize budgets OK");
