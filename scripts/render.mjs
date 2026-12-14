// One Node web service, four browser networks. Resolve their public URLs at
// startup so a Render-assigned suffix never leaves stale links in a build.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { artifacts } from "./networks.mjs";
import { shops } from "../src/data.js";
import { middleware } from "./local-api.mjs";

const port = Number(process.env.PORT || 5193);
const render = process.env.RENDER_EXTERNAL_URL;
const home = new URL(render || "http://127.0.0.1:" + port).origin;
const urls = Object.fromEntries(shops.map(({ id }) => [id, home + "/" + id]));
const manifests = new Map();
for (const id of ["kerfpact", ...Object.keys(urls)]) {
  const prefix = id === "kerfpact" ? "/" : "/" + id + "/";
  for (const [path, data] of Object.entries(artifacts(id, urls, home))) {
    manifests.set(
      prefix + path,
      path === "site.json"
        ? JSON.stringify({ id, urls, home, hosted: true })
        : data,
    );
  }
}
const api = middleware(home, { hosted: true });
const mime = new Map(
  Object.entries({
    js: "text/javascript",
    mjs: "text/javascript",
    json: "application/json",
    html: "text/html; charset=utf-8",
    svg: "image/svg+xml",
    woff2: "font/woff2",
    css: "text/css",
    zip: "application/zip",
    txt: "text/plain; charset=utf-8",
  }),
);
const server = createServer((req, res) => {
  const serve = async () => {
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405).end();
      return;
    }
    try {
      const path = new URL(req.url, home).pathname;
      if (path === "/healthz") {
        res.writeHead(200, { "Content-Type": "text/plain" }).end("ok");
        return;
      }
      if (Object.hasOwn(urls, path.slice(1))) {
        res.writeHead(308, { Location: path + "/" }).end();
        return;
      }
      const file = path.endsWith("/") ? path + "index.html" : path;
      const type = mime.get(file.split(".").at(-1));
      if (!type || !/^\/[\w./-]+$/.test(file) || file.includes(".."))
        throw Error();
      const dir = Object.hasOwn(urls, file.split("/")[1])
        ? "dist/workshops"
        : "dist/kerfpact";
      const data = manifests.get(file) ?? (await readFile(dir + file));
      res.writeHead(200, {
        "Content-Type": type,
        "Content-Length": Buffer.byteLength(data),
        "Access-Control-Allow-Origin": "*",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": file.includes("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
      });
      res.end(data);
    } catch {
      res.writeHead(404).end("Not found");
    }
  };
  return api(req, res, serve);
});
server.listen(port, render ? "0.0.0.0" : "127.0.0.1", () =>
  console.log("KerfPact ready at " + home),
);
process.once("SIGTERM", () => server.close());
