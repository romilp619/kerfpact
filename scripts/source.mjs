import { zipSync } from "fflate";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
export function sourceKit() {
  const files = {};
  function include(path) {
    if (!existsSync(path)) return;
    if (statSync(path).isDirectory())
      for (const child of readdirSync(path)) include(path + "/" + child);
    else files[path] = new Uint8Array(readFileSync(path));
  }
  for (const p of [
    "src",
    "public",
    "tests",
    "scripts",
    "drizzle",
    "server",
    "package.json",
    "package-lock.json",
    "index.html",
    "LICENSE",
    "README.md",
    "NOTICE",
    ".gitignore",
  ])
    include(p);
  return Buffer.from(zipSync(files, { level: 6 }));
}
