import { unzipSync, zipSync, strToU8 } from "fflate";
import { download } from "./export";
import { artifacts } from "../scripts/networks.mjs";
// Export a self-contained workshop peer. No origin or credential is embedded.
export async function agentKit(rows, name) {
  const response = await fetch("./kerfpact-source.zip");
  if (!response.ok) throw Error("Source kit unavailable.");
  const base = unzipSync(new Uint8Array(await response.arrayBuffer()));
  const files = {};
  for (const [path, bytes] of Object.entries(base)) {
    if (
      path.startsWith("public/runtime/") ||
      path === "public/bridge/action-bridge.html" ||
      path === "public/site-actions.js"
    )
      files[path.slice(7)] = bytes;
    if (
      [
        "src/solver.js",
        "src/data.js",
        "src/offers.js",
        "src/verify.js",
      ].includes(path)
    )
      files[path] = bytes;
    if (path === "LICENSE" || path === "NOTICE") files[path] = bytes;
  }
  const docs = artifacts("grainworks", {}, "./");
  const id = "workshop",
    network = id + "_stock";
  for (let [key, value] of Object.entries(docs)) {
    const json = JSON.parse(
      value
        .replaceAll("grainworks", id)
        .replaceAll("Grainworks", "the workshop"),
    );
    if (key === "agent-manifest.json") json.brand = name;
    if (key.endsWith("network.json")) {
      json.metadata.description =
        "Workshop sheet inventory. Verify availability with the owner before pickup.";
      json.tools[0].function.description = json.metadata.description;
    }
    files[key.replace("grainworks", id)] = strToU8(
      JSON.stringify(json, null, 2),
    );
  }
  files["inventory.json"] = strToU8(
    JSON.stringify(
      rows.map(({ w, h, price, material, thickness }, i) => ({
        w,
        h,
        price,
        material,
        thickness,
        id: "W" + (i + 1),
        available: true,
        shop: id,
      })),
      null,
      2,
    ),
  );
  files["index.html"] = strToU8(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Workshop inventory</title><style>body{font:16px system-ui;max-width:670px;margin:7vh auto;padding:18px;background:#fafaf7;color:#24251f}button{background:#e2561e;color:white;padding:14px;border:0;border-radius:8px;font:inherit;cursor:pointer}pre{white-space:pre-wrap;line-height:2;font:inherit}a{color:#466040}</style><h1></h1><button>Check availability</button><pre aria-live="polite"></pre><a href="./agent-manifest.json">Agent manifest</a> · <a href="./workshop_stock.network.json">Network</a><script type="module" src="./app.js"></script></html>`,
  );
  files["app.js"] = strToU8(`import {Engine} from './runtime/engine.js'
 const engine=new Engine({originUrl:new URL('./',location.href).href.replace(/\\/$/,'')})
 const {manifest}=await engine.loadTop();const llm=engine.top.llm
 document.querySelector('h1').textContent=manifest.brand
 llm.chat=async ({tools,messages})=>{
 const res=messages.find(m=>m.role==='tool')
 if(res){
 if(!res.content.startsWith('{'))throw Error(res.content);const obj=JSON.parse(res.content)
 const content=obj.text||obj.result?.rows?.map(r=>r.id+' · '+r.material+' '+r.thickness+' mm · '+r.w+' × '+r.h+' mm · ₹'+r.price).join('\\n')||'No available sheets.'
 return {content,toolCalls:[],finishReason:'stop'}
 }
 const name=tools.map(t=>t.function.name).find(n=>n==='stock_reader'||n==='website_inventory')
 return {content:'',finishReason:'tool_calls',toolCalls:[{id:crypto.randomUUID(),type:'function',function:{name,arguments:JSON.stringify(name==='stock_reader'?{request:'List current sheets'}:{})}}]}
 }
 document.querySelector('button').onclick=async()=>{const out=document.querySelector('pre');try{out.textContent=await engine.run('List available sheets')}catch(e){out.textContent=e.message}}
 `);
  files["_headers"] = strToU8("/*\n  Access-Control-Allow-Origin: *\n");
  files["README.txt"] = strToU8(
    "Publish this folder at an HTTPS origin or subpath. Serve public JSON with Access-Control-Allow-Origin: *. Permit embedding of bridge/action-bridge.html. Share the site URL plus /" +
      network +
      " with callers. Edit inventory.json when stock changes. This is a static stock snapshot with no booking or auto-sync. The action exposes available sheets only. No provider keys are required.",
  );
  download("kerfpact-workshop.zip", zipSync(files), "application/zip");
}
