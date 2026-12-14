import { createServer } from "vite";
import { artifacts } from "./networks.mjs";
import { localUrls } from "../src/data.js";
import { sourceKit } from "./source.mjs";
import { middleware } from "./local-api.mjs";
const home = "http://127.0.0.1:5180";
for (const [id, url] of Object.entries({ kerfpact: home, ...localUrls })) {
  const files = artifacts(id, localUrls, home);
  const server = await createServer({
    cacheDir: "node_modules/.vite-" + id,
    server: {
      host: "127.0.0.1",
      port: Number(new URL(url).port),
      strictPort: true,
      cors: true,
      fs: {
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem}",
          "**/.git/**",
          "**/.tmp/**",
          "**/.sites/**",
        ],
      },
    },
    plugins: [
      {
        name: "kerfpact",
        configureServer(s) {
          if (id === "kerfpact") s.middlewares.use(middleware(home));
          s.middlewares.use((req, res, next) => {
            const key = req.url.slice(1).split("?")[0];
            if (key === "kerfpact-source.zip" && id === "kerfpact") {
              res.setHeader("Content-Type", "application/zip");
              return res.end(sourceKit());
            }
            if (!Object.hasOwn(files, key)) return next();
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Access-Control-Allow-Origin", "*");
            res.end(files[key]);
          });
        },
      },
    ],
  });
  await server.listen();
  console.log(id, url);
}
