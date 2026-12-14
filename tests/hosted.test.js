import test from "node:test";
import assert from "node:assert/strict";
import { toolHeaders } from "../src/client.js";
import { artifacts } from "../scripts/networks.mjs";
import { shops } from "../src/data.js";

test("Hosted optional calls include only the chosen service keys", () => {
  const keys = { Mistral: "test-m", Firecrawl: "test-f", Tavily: "test-t" };
  assert.deepEqual(toolHeaders("list", {}, keys), {});
  assert.deepEqual(toolHeaders("search", {}, keys), {
    "X-KerfPact-Tavily": "test-t",
  });
  assert.deepEqual(toolHeaders("belongings", { brief: "Camera" }, keys), {
    "X-KerfPact-Mistral": "test-m",
  });
  assert.deepEqual(
    toolHeaders("belongings", { url: "https://example.com/" }, keys),
    { "X-KerfPact-Mistral": "test-m", "X-KerfPact-Firecrawl": "test-f" },
  );
  assert.throws(() => toolHeaders("design", {}, {}), /Model settings/);
});
test("Render networks reference the deployed public host", () => {
  const home = "https://example.onrender.com";
  const urls = Object.fromEntries(shops.map(({ id }) => [id, home + "/" + id]));
  const docs = artifacts("kerfpact", urls, home);
  assert.deepEqual(JSON.parse(docs["agent-manifest.json"]).allowed_peers, [
    home,
  ]);
  for (const { id } of shops)
    assert.equal(
      JSON.parse(docs["links.json"]).networks.kerfpact[id + "_stock"],
      urls[id] + "/" + id + "_stock",
    );
});
