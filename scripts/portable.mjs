// Run an already built local distribution using only Node and SQLite.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

import { middleware } from "./local-api.mjs";
const mime = {
  js: "text/javascript",
  mjs: "text/javascript",
  json: "application/json",
  html: "text/html; charset=utf-8",
  svg: "image/svg+xml",
  woff2: "font/woff2",
  css: "text/css",
  zip: "application/zip",
  txt: "text/plain",
};
const home = "http://127.0.0.1:5180";
const api = middleware(home);
for (const [index, id] of [
  "kerfpact",
  "grainworks",
  "formlab",
  "remake",
].entries()) {
  const folder = "dist/" + (index ? "workshops/" : "") + id;
  const port = 5180 + index;
  const server = createServer((req, res) => {
    const serve = async () => {
      try {
        const path = new URL(req.url, home).pathname;
        const file = path.endsWith("/") ? path + "index.html" : path;
        if (!/^\/[\w./-]+$/.test(file) || file.includes("..")) throw Error();
        const subsite = !index && /^\/(grainworks|formlab|remake)\//.test(file);
        const data = await readFile(
          (subsite ? "dist/workshops" : folder) + file,
        );
        res.writeHead(200, {
          "Content-Type":
            mime[file.split(".").at(-1)] || "application/octet-stream",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "no-cache",
        });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end("Not found");
      }
    };
    if (!index) return api(req, res, serve);
    serve();
  });
  await new Promise((resolve, reject) =>
    server.once("error", reject).listen(port, "127.0.0.1", resolve),
  );
}
console.log(
  "KerfPact is ready at " +
    home +
    "/. Keep this window open while using the studio.",
);
