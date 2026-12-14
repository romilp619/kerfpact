import fs from "node:fs";
import { zipSync, unzipSync } from "fflate";
const assets = fs.readdirSync("dist/kerfpact/assets");
const files = {};
function add(p) {
  if (fs.statSync(p).isDirectory()) {
    for (let file of fs.readdirSync(p))
      if (!p.endsWith("/assets") || assets.includes(file)) add(p + "/" + file);
  } else files[p] = fs.readFileSync(p);
}
for (const p of [
  "dist/kerfpact",
  "dist/workshops",
  "drizzle",
  "package.json",
  "LICENSE",
  "NOTICE",
  "README.md",
  "scripts/local-api.mjs",
  "scripts/portable.mjs",
  "server/api.js",
])
  add(p);
files["START HERE.txt"] = Buffer.from(
  "Extract this archive. With Node 24 installed, run npm start from this folder. Open http://127.0.0.1:5180/ and choose Design lab. See README.md for optional AI configuration. Source is in dist/kerfpact/kerfpact-source.zip.",
);
const zip = zipSync(files, { level: 6 });
const src = unzipSync(unzipSync(zip)["dist/kerfpact/kerfpact-source.zip"]);
if (
  !src["src/Lab.jsx"] ||
  !src["src/verify.js"] ||
  Object.keys(files)
    .concat(Object.keys(src))
    .some((s) => /\.env|\.db$|wsl-env-path/.test(s))
)
  throw Error("Unexpected archive content");
fs.writeFileSync("KerfPact-Local.zip", zip);
console.log("Local build verified", zip.length);
