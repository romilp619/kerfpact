import test from "node:test";
import assert from "node:assert/strict";
import { database } from "../scripts/local-api.mjs";
import { api } from "../server/api.js";
import { geometry, designs, matches, benchmark } from "../src/designs.js";

function setup(t) {
  const origin = "https://planner.example";
  const env = {
    DB: database(),
    TAVILY_API_KEY: "dummy",
    FIRECRAWL_API_KEY: "dummy",
    MISTRAL_API_KEY: "dummy",
  };
  t.after(() => env.DB.close());
  return () => {
    let cookie = "";
    return async (action = "list", data = {}, status = 200) => {
      const result = await api(
        new Request(origin + "/api/" + action, {
          method: "POST",
          headers: { origin, cookie, "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }),
        env,
      );
      if (result.headers.has("set-cookie"))
        cookie = result.headers.get("set-cookie").split(";")[0];
      if (status) assert.equal(result.status, status, action);
      return { ...(await result.json()), status: result.status };
    };
  };
}
test("only one simultaneous hold, code at handoff, one participant report", async (t) => {
  const create = setup(t),
    owner = create(),
    buyers = [create(), create()];
  const { id } = await owner("publish", {
    ...benchmark,
    name: "Sample",
    pickup: "Front desk",
    confirm: true,
  });
  await owner("reserve", { id }, 409);
  const results = await Promise.all(buyers.map((f) => f("reserve", { id }, 0)));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const buyer = buyers[results.findIndex((r) => r.status === 200)];
  const outsider = buyers[results.findIndex((r) => r.status === 409)];
  assert.equal((await outsider()).sheets.length, 0);
  const listing = await owner();
  assert.equal(listing.sheets[0].code, null);
  assert.equal(listing.impact.count, 0);
  const { code } = (await buyer()).sheets[0];
  await owner("collect", { id, code: "incorrect" }, 409);
  await owner("collect", { id, code });
  await buyer("finish", { id, project: "Desk organizer", baseline: 100 });
  await buyer("finish", { id, project: "Desk organizer", baseline: 100 }, 409);
  assert.deepEqual((await outsider()).impact, {
    area: 454 * 415,
    count: 1,
    builds: 1,
  });
});
test("vendor budgets are enforced before the next outbound request", async (t) => {
  const caller = setup(t)();
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json({
      data: { markdown: "Available offcuts 400x500" },
      results: [],
      choices: [{ message: { content: '{"rows":[{"price":2106}]}' } }],
    });
  });
  const url = "https://example.org/products";
  for (let i = 0; i < 5; i++)
    assert.equal((await caller("import", { url })).rows[0].price, "");
  await caller("import", { url }, 429);
  for (let i = 0; i < 5; i++) await caller("design", { brief: "shelf" });
  await caller("design", { brief: "shelf" }, 429);
  for (let i = 0; i < 10; i++) await caller("search", { location: "Pune" });
  await caller("search", { location: "Pune" }, 429);
  assert.equal(calls, 25);
});
test("all 60 models have non-overlapping panels with exact cut lists", () => {
  for (const { id } of designs)
    for (const scale of [0, 1, 2])
      for (const t of [6, 9, 12, 18]) {
        const { panels, parts } = geometry(id, scale, t);
        assert.equal(
          panels.length,
          parts.reduce((n, p) => n + p.q, 0),
        );
        for (const [i, p] of panels.entries()) {
          const part = parts[p.i];
          assert.equal(p.dim[p.axis], t);
          assert.deepEqual(
            p.dim.filter((_, k) => k !== p.axis),
            [part.w, part.h],
          );
          assert.ok(p.dim.every((n) => n > 0 && Number.isInteger(n)));
          for (const q of panels.slice(i + 1))
            assert.ok(
              p.pos.some(
                (v, k) =>
                  2 * Math.abs(v - q.pos[k]) >= p.dim[k] + q.dim[k] - 1e-6,
              ),
              id + " " + p.name + " " + q.name,
            );
        }
      }
  const options = {
    type: "desk",
    scale: 1,
    thickness: 12,
    material: benchmark.material,
    budget: 100,
  };
  assert.equal(matches(options, [benchmark]).plan.placed, 7);
  assert.equal(matches(options, [{ ...benchmark, price: 101 }]).fit, false);
});
