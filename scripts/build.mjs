import { build } from "vite";
import { shops, localUrls } from "../src/data.js";
import { artifacts } from "./networks.mjs";
import { sourceKit } from "./source.mjs";
import { mkdirSync, writeFileSync, readFileSync, cpSync } from "node:fs";
import { dirname } from "node:path";
const home =
  process.env.RENDER_EXTERNAL_URL ||
  process.env.PLANNER_ORIGIN ||
  "http://127.0.0.1:5180";
const workshops =
  process.env.RENDER_EXTERNAL_URL || process.env.WORKSHOP_ORIGIN || "";
const urls = workshops
  ? Object.fromEntries(shops.map((s) => [s.id, workshops + "/" + s.id]))
  : localUrls;
const put = (path, data) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
};
await build({
  base: "./",
  build: { outDir: "dist/kerfpact", target: "es2022", emptyOutDir: true },
});
const base = "dist/kerfpact/";
for (const file of ["solver", "data", "verify", "offers"])
  cpSync("src/" + file + ".js", base + "src/" + file + ".js");
for (const shop of shops)
  cpSync(base, "dist/workshops/" + shop.id, { recursive: true });
for (const id of ["kerfpact", ...shops.map((s) => s.id)]) {
  const dir = id === "kerfpact" ? base : "dist/workshops/" + id + "/";
  for (const [path, data] of Object.entries(artifacts(id, urls, home)))
    put(dir + path, data);
  const notices = [
    "react",
    "react-dom",
    "lucide-react",
    "three",
    "fflate",
    "@fontsource-variable/inter",
  ]
    .map(
      (d) => d + "\n" + readFileSync("node_modules/" + d + "/LICENSE", "utf8"),
    )
    .join("\n\n");
  put(dir + "NOTICE.txt", readFileSync("NOTICE", "utf8") + "\n" + notices);
  put(
    dir + "_headers",
    "/*\n  Access-Control-Allow-Origin: *\n  X-Content-Type-Options: nosniff\n",
  );
}
put(base + "kerfpact-source.zip", sourceKit());
put(
  "dist/workshops/index.html",
  '<!doctype html><title>KerfPact workshops</title><meta http-equiv="refresh" content="0; url=./grainworks/">',
);
