import test from "node:test";
import assert from "node:assert/strict";
import {
  item,
  initialBrief,
  designsFor,
  checked,
  ranked,
} from "../src/pact.js";
import { quote } from "../src/offers.js";
import { verifyProposal } from "../src/verify.js";
import { shops, samples } from "../src/data.js";
const b = initialBrief();
const choices = designsFor(b);
const bid = (rows) =>
  quote(
    rows,
    choices.map((x) => x.p),
  );
const peers = shops.map(({ id }) => {
  const rows = samples(id);
  return { shop: id, rows, quotes: bid(rows), at: Date.now() };
});
const run = (rows) => checked(b, choices, rows);
const best = ranked(run(peers).offers, "Lowest price")[0];
const validate = ({ p, plan, stock, objects, at }, now = at) =>
  verifyProposal(p, plan, stock, objects, b.items, now, at);
test("Full-scale layouts support 1–8 objects and drawer placement", () => {
  for (let length = 1; length <= 8; length++) {
    const items = Array.from({ length }, () => item("phone"));
    const designs = designsFor({ ...b, items });
    assert.ok(designs.length >= 2);
    for (const d of designs) {
      assert.equal(d.objects.length, length);
      assert.ok(
        d.objects.every((o) => o.area.group && !o.issue && o.scale === 100),
      );
      assert.ok(d.spec.w <= b.limit);
    }
  }
  assert.throws(() => designsFor({ ...b, items: [] }));
  assert.throws(() =>
    designsFor({ ...b, items: Array.from({ length: 9 }, () => item("phone")) }),
  );
  assert.throws(() =>
    designsFor({ ...b, items: [item("parcel", [0, 80, 32])] }),
  );
  assert.throws(() => designsFor({ ...b, limit: 100 }));
});
test("Fresh quotes meet all checks and can be ranked by preferred size", () => {
  const report = run(peers);
  assert.equal(report.rejected.length, 0);
  assert.ok(report.offers.length >= 3);
  assert.ok(report.offers.every((o) => validate(o).ok));
  assert.equal(best.plan.price, 270);
  assert.equal(
    ranked(report.offers, "Closest size", choices[0].model.size)[0].index,
    0,
  );
  assert.equal(ranked(report.offers, "Fewest pickups")[0].shops.length, 1);
  const byWaste = ranked(report.offers, "Least waste");
  const waste = (q) => q.plan.area - q.plan.used;
  assert.ok(byWaste.every((o) => waste(o) >= waste(byWaste[0])));
});
test("Withdrawing a sheet yields a distinct joint offer", () => {
  const rows = peers[0].rows.filter((s) => s.id !== "G02");
  const next = ranked(
    run([{ ...peers[0], rows, quotes: bid(rows) }, ...peers.slice(1)]).offers,
    "Lowest price",
  )[0];
  assert.equal(next.plan.price, 290);
  assert.equal(next.shops.length, 2);
  const reverse = ranked(
    run([...peers.slice(1).reverse(), { ...peers[0], rows, quotes: bid(rows) }])
      .offers,
    "Lowest price",
  )[0];
  assert.equal(reverse.signature, next.signature);
  assert.notEqual(best.signature, next.signature);
  assert.ok(validate(next).ok);
});
test("Verifier rejects invalid offers even after JSON transport", () => {
  assert.ok(validate(JSON.parse(JSON.stringify(best))).ok);
  for (const mutate of [
    (o) => o.plan.price++,
    (o) => (o.p.budget = 1),
    (o) => (o.stock = []),
    (o) => (o.plan.pages[0].sheet.available = false),
    (o) => (o.plan.pages[0].cuts[0].x = -1),
    (o) => o.plan.pages[0].cuts[0].w++,
    (o) => (o.plan.pages[0].cuts[1].label = o.plan.pages[0].cuts[0].label),
    (o) => o.plan.pages[0].cuts.pop(),
    (o) => o.plan.pages[0].free.push(o.plan.pages[0].cuts[0]),
    (o) => delete o.plan.pages[0].free,
    (o) => (o.plan.utilization = 1000),
    (o) => (o.plan.pages = null),
    (o) => (o.objects[0].scale = 95),
    (o) => (o.objects[0].x = 99999),
    (o) => (o.objects[0].x = o.objects[1].x),
    (o) => (o.objects[2].area.group = null),
  ]) {
    const copy = structuredClone(best);
    mutate(copy);
    assert.equal(validate(copy).ok, false, mutate.toString());
  }
  assert.equal(validate(best, best.at + 120001).ok, false);
  assert.equal(validate(best, best.at - 1).ok, false);
  const broken = run([
    {
      ...peers[0],
      quotes: [{}, null, { index: "0", plan: peers[0].quotes[0].plan }],
    },
  ]);
  assert.equal(broken.rejected.length, 3);
});
