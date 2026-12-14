import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  stock,
  shops,
  localUrls,
  samples,
  validInventory,
} from "../src/data.js";
import { solve, alternative, total } from "../src/solver.js";
import { artifacts } from "../scripts/networks.mjs";
import { parseBrief } from "../src/network.js";
import {
  AgentNetwork,
  validateNetwork,
  filterSlyData,
} from "../public/runtime/kernel.js";
import { consumeRemoteBudget } from "../public/runtime/runner.js";
import { RemoteRegistry } from "../public/runtime/remote.js";
import {
  manifestAllowsPeer,
  selectPeerRouter,
} from "../public/runtime/engine.js";

test("original cut list", () => {
  const plan = solve(initial, stock);
  assert.equal(plan.placed, 9);
  assert.equal(plan.price, 480);
  assert.equal(plan.utilization.toFixed(1), "85.6");
});
test("workshop disappears and the maker approves a 1 mm adjustment", () => {
  const p = {
    ...initial,
    ...parseBrief("12 signs 100 × 150 mm, 6 mm birch, under ₹500"),
  };
  assert.equal(p.budget, 500);
  const plan = solve(p, stock);
  assert.equal(plan.price, 180);
  assert.equal(plan.placed, 12);
  const revised = stock.filter((s) => s.id !== "F03");
  assert.equal(solve(p, revised).placed, 11);
  const choice = alternative(p, revised);
  assert.equal(choice.next.parts[0].w, 99);
  assert.equal(p.parts[0].w, 100);
  assert.equal(choice.alt.price, 165);
  assert.equal(choice.alt.placed, 12);
});
test("invalid dimensions, limits, missing stock and zero budget", () => {
  assert.throws(() => solve({ ...initial, kerf: -1 }, stock));
  assert.throws(() =>
    solve({ ...initial, parts: [{ w: 1, h: 2, q: 151 }] }, stock),
  );
  assert.equal(solve({ ...initial, budget: 0 }, stock).placed, 0);
  assert.equal(solve(initial, []).missing.length, 9);
});
test("rotation, clearance and kerf are enforced", () => {
  const p = { ...initial, parts: [{ w: 200, h: 300, q: 2 }] },
    s = [{ ...stock[0], w: 610, h: 210 }];
  assert.equal(solve({ ...p, rotate: false }, s).placed, 0);
  assert.equal(solve({ ...p, margin: 4 }, s).placed, 1);
  assert.equal(solve({ ...p, margin: 3 }, s).placed, 2);
});
test("120 varied layouts preserve dimensions, budget, stock identity and blade gaps", () => {
  let seed = 5345;
  const rng = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let i = 0; i < 120; i++) {
    const p = {
      ...initial,
      kerf: rng(5),
      margin: rng(16),
      budget: 150 + rng(1600),
      parts: Array.from({ length: rng(5) + 1 }, () => ({
        w: 20 + rng(690),
        h: 10 + rng(430),
        q: 1 + rng(7),
      })),
    };
    const result = solve(p, stock);
    assert.ok(result.price <= p.budget);
    assert.equal(result.placed + result.missing.length, total(p));
    assert.equal(
      new Set(result.pages.map((a) => a.sheet.id)).size,
      result.pages.length,
    );
    for (const { sheet: s, cuts } of result.pages) {
      for (const [index, a] of cuts.entries()) {
        assert.ok(
          a.x >= p.margin &&
            a.y >= p.margin &&
            a.x + a.w <= s.w - p.margin &&
            a.y + a.h <= s.h - p.margin,
        );
        assert.equal(a.w, p.parts[a.i][a.turn ? "h" : "w"]);
        assert.equal(a.h, p.parts[a.i][a.turn ? "w" : "h"]);
        for (const b of cuts.slice(index + 1))
          assert.ok(
            a.x + a.w + p.kerf <= b.x ||
              b.x + b.w + p.kerf <= a.x ||
              a.y + a.h + p.kerf <= b.y ||
              b.y + b.h + p.kerf <= a.y,
          );
      }
    }
  }
});
test("four published agent networks pass reference validation", () => {
  for (const id of ["kerfpact", ...shops.map((s) => s.id)]) {
    const files = artifacts(id, localUrls, "http://127.0.0.1:5180");
    const manifest = JSON.parse(files["agent-manifest.json"]),
      entry = manifest.networks[0];
    const network = new AgentNetwork(
      JSON.parse(files[entry.hocon.slice(2)]),
      entry.name,
    );
    assert.deepEqual(validateNetwork(network).errors, []);
    assert.equal(network.findFrontMan(), entry.front_man);
    if (id !== "kerfpact") assert.ok(validInventory(samples(id), id));
  }
});
test("reject bad network, origin, cycles, excess calls and private fields", () => {
  const invalid = new AgentNetwork(
    { tools: [{ name: "bad", instructions: "missing", tools: ["x"] }] },
    "bad",
  );
  assert.ok(validateNetwork(invalid).errors.length);
  const reg = new RemoteRegistry(),
    url = localUrls.remake;
  assert.throws(
    () => reg.checkCycle([RemoteRegistry.keyOf(url, "stock")], url, "stock"),
    /cycle/,
  );
  assert.equal(
    manifestAllowsPeer("https://unlisted.example", { allowed_peers: [url] }),
    false,
  );
  assert.match(
    consumeRemoteBudget({ remoteCalls: 4, maxRemoteCalls: 4 }, "shop"),
    /limit/,
  );
  assert.deepEqual(filterSlyData({ privateNote: "private" }, []), {});
  assert.equal(
    selectPeerRouter({ baseUrl: "browser://kerfpact" }).baseUrl,
    "browser://kerfpact",
  );
});
