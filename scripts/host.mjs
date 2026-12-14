// Package a self-contained Worker with CORS-enabled agent artifacts.
// Identical assets across the three workshop sites share the same bytes.
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  statSync,
  readdirSync,
  cpSync,
} from "node:fs";
import { createHash } from "node:crypto";
const mime = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  mjs: "text/javascript",
  woff2: "font/woff2",
  svg: "image/svg+xml",
  json: "application/json",
  zip: "application/zip",
  txt: "text/plain",
};
const unified = process.argv.includes("--unified");
for (const [site, dir] of unified
  ? [["unified", "kerfpact"]]
  : [
      ["kerfpact", "kerfpact"],
      ["kerfpact-workshops", "workshops"],
    ]) {
  const root = ".sites/" + site + "/",
    project = JSON.parse(readFileSync(root + ".openai/hosting.json"));
  const routes = {},
    data = {};
  function collect(path, source = dir) {
    const file = "dist/" + source + path;
    if (statSync(file).isDirectory()) {
      for (const f of readdirSync(file)) collect(path + "/" + f, source);
      return;
    }
    const extension = path.split(".").at(-1);
    if (
      source === "workshops" &&
      path.includes("/assets/") &&
      !readdirSync("dist/kerfpact/assets").includes(path.split("/").at(-1))
    )
      return;
    if (!mime[extension]) return;
    const content = readFileSync(file),
      key = createHash("sha256").update(content).digest("hex");
    const bin = ["woff2", "zip"].includes(extension);
    data[key] = content.toString(bin ? "base64" : "utf8");
    routes[path] = [key, mime[extension], bin];
  }
  const main = site !== "kerfpact-workshops";
  collect("");
  if (unified)
    for (const id of ["grainworks", "formlab", "remake"])
      collect("/" + id, "workshops");

  const js =
    (main
      ? readFileSync("server/api.js", "utf8").replace(
          "export async function api",
          "async function api",
        )
      : "") +
    `\nconst routes=${JSON.stringify(routes)},data=${JSON.stringify(data)};
 export default {async fetch(request,env){
 ${main ? `if(new URL(request.url).pathname.startsWith('/api/'))return api(request,env);` : ""}
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, HEAD, OPTIONS','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 let url=new URL(request.url),path=url.pathname;
 if(routes[path+'/index.html'])return Response.redirect(url.origin+path+'/',302);
 if(path.endsWith('/'))path+='index.html';
 const item=routes[path];
 if(!item)return new Response('Not found',{status:404,headers});
 const [key,type,bin]=item;
 headers['Content-Type']=type;
 if(type==='application/zip')headers['Content-Disposition']='attachment; filename=kerfpact-source.zip';
 const body=request.method==='HEAD'?null:bin?Uint8Array.from(atob(data[key]),c=>c.charCodeAt(0)):data[key];
 return new Response(body,{headers});
 }}`;
  mkdirSync(root + "dist/server", { recursive: true });
  mkdirSync(root + "dist/.openai", { recursive: true });
  if (main) cpSync("drizzle", root + "drizzle", { recursive: true });
  for (const folder of ["", "dist/"])
    writeFileSync(
      root + folder + ".openai/hosting.json",
      JSON.stringify(
        { project_id: project.project_id, ...(main && { d1: "DB" }) },
        null,
        2,
      ),
    );
  writeFileSync(root + "worker.mjs", js);
  writeFileSync(root + "dist/server/index.js", js);
  writeFileSync(root + ".gitignore", "dist/\n");
  writeFileSync(
    root + "README.md",
    "KerfPact HTTP worker. Copy worker.mjs to dist/server/index.js and .openai/hosting.json to dist/.openai/hosting.json. Source kit is served from the planner.\n",
  );
  console.log(
    site,
    Object.keys(routes).length,
    "routes",
    Buffer.byteLength(js),
    "bytes",
  );
}
