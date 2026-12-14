import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { api } from "../server/api.js";
export function database(path = ":memory:") {
  const db = new DatabaseSync(path);
  db.exec("CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)");
  for (const f of readdirSync("drizzle")
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (db.prepare("SELECT name FROM migrations WHERE name=?").get(f)) continue;
    db.exec("BEGIN");
    db.exec(readFileSync("drizzle/" + f, "utf8"));
    db.prepare("INSERT INTO migrations VALUES (?)").run(f);
    db.exec("COMMIT");
  }
  return {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        bind(...args) {
          return {
            first: () => stmt.get(...args),
            all: () => ({ results: stmt.all(...args) }),
          };
        },
      };
    },
    close: () => db.close(),
  };
}
export function middleware(origin, { hosted = false } = {}) {
  mkdirSync(".tmp", { recursive: true });
  const env = {
    DB: database(hosted ? ".tmp/hosted.db" : ".tmp/exchange.db"),
    hosted,
  };
  const keys = ["TAVILY_API_KEY", "FIRECRAWL_API_KEY", "MISTRAL_API_KEY"];
  if (!hosted) {
    for (const k of keys) env[k] = process.env[k];
    const source =
      process.env.KERFPACT_WSL_ENV ||
      process.env.OFFCUT_WSL_ENV ||
      (process.platform === "win32" && existsSync(".tmp/wsl-env-path")
        ? readFileSync(".tmp/wsl-env-path", "utf8")
            .replace(/^\uFEFF/, "")
            .trim()
        : "");
    if (source) {
      const python = `import sys,json
data={}
for line in open(sys.argv[1]):
 k,_,v=line.strip().removeprefix("export ").partition("=")
 if k in sys.argv[2:]: data[k]=v.strip().strip(chr(34)).strip(chr(39))
print(json.dumps(data))`;
      try {
        const values = JSON.parse(
          execFileSync(
            "wsl.exe",
            ["--", "python3", "-c", python, source, ...keys],
            { encoding: "utf8" },
          ),
        );
        for (const k of keys) if (values[k]) env[k] = values[k];
      } catch {
        console.warn(
          "KerfPact could not load WSL settings. Check KERFPACT_WSL_ENV. Manual tools remain available.",
        );
      }
    }
  }
  return async (req, res, next) => {
    if (!req.url.startsWith("/api/")) return next();
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 1900000) {
          res.statusCode = 413;
          return res.end();
        }
        chunks.push(chunk);
      }
      const result = await api(
        new Request(origin + req.url, {
          method: req.method,
          headers: req.headers,
          body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
        }),
        env,
      );
      res.writeHead(result.status, Object.fromEntries(result.headers));
      res.end(Buffer.from(await result.arrayBuffer()));
    } catch {
      res.statusCode = 500;
      res.end();
    }
  };
}
