import { test } from "node:test";
import assert from "node:assert/strict";
import {
  startDesign,
  alter,
  build,
  alternatives,
  result,
  leaves,
} from "../src/furniture.js";
import { applyEdits, localEdits } from "../src/edits.js";
import { designs } from "../src/designs.js";
import { layoutDecor, place, preset } from "../src/decor.js";
import { stock } from "../src/data.js";
const seed = startDesign({
  type: "shelf",
  scale: 1,
  budget: 800,
  material: "Birch plywood",
  thickness: 12,
});
test("each drawer holds its own items within the inner wall dimensions", () => {
  const spec = alter(alter(seed, "drawer", "rab"), "drawer", "rba");
  const model = build(spec);
  const phone = { id: "phone", kind: "phone", turn: 0, scale: 100 };
  const decor = place(spec, model, phone, "drawer:rab", true);
  const [p] = layoutDecor({ decor }, model);
  const base = model.panels.find(
    (q) => q.name === "Drawer base" && q.group === "rab",
  );
  assert.equal(p.issue, undefined);
  assert.equal(p.y, base.pos[1] + seed.thickness / 2);
  assert.equal(p.area.W, base.dim[0] - 2 * seed.thickness);
  assert.equal(p.area.D, base.dim[2] - 2 * seed.thickness);
  const pair = place(
    { decor },
    model,
    { ...phone, id: "second" },
    "drawer:rba",
    true,
  );
  assert.equal(pair[1].path, "drawer:rba");
  assert.ok(layoutDecor({ decor: pair }, model).every((x) => !x.issue));
  assert.throws(
    () => place(spec, model, { ...phone, kind: "laptop" }, "drawer:rab", true),
    /No space/,
  );
  assert.ok(
    preset({ ...spec, decor: pair }, model).some((q) => q.id === "second"),
  );
  const shallow = build({ ...spec, d: 130 });
  const rotated = place(spec, shallow, phone, "drawer:rab", true);
  assert.equal(rotated[0].turn, 1);
  assert.equal(
    layoutDecor({ decor }, shallow)[0].issue,
    "Too large for this surface.",
  );
});
function verify(s) {
  const r = result(s, stock),
    model = r.model;
  assert.equal(model.panels.length, r.plan.placed + r.plan.missing.length);
  assert.equal(
    new Set(model.panels.map((x) => x.key)).size,
    model.panels.length,
  );
  for (const p of model.panels) {
    assert.ok(
      p.pos.every(
        (v, i) => 2 * Math.abs(v) + p.dim[i] <= model.size[i] + 0.001,
      ),
      s.type + " " + p.key,
    );
    assert.equal(p.dim[p.axis], s.thickness);
    assert.deepEqual(
      p.dim.filter((v, i) => i !== p.axis),
      [model.parts[p.i].w, model.parts[p.i].h],
    );
  }
}
test("editor starts all 60 template variants and preserves panel geometry", () => {
  for (const { id } of designs)
    for (const scale of [0, 1, 2])
      for (const thickness of [6, 9, 12, 18]) {
        const s = startDesign({
          type: id,
          scale,
          thickness,
          budget: 800,
          material: seed.material,
        });
        verify(s);
        const cell = leaves(build(s)).sort((a, b) => b.W - a.W)[0];
        if (cell.W > thickness + 80) verify(alter(s, "divider", cell.path));
      }
});
test("white and ivory are distinct finishes for local and model edits", () => {
  for (const [text, expected] of [
    ["pure white finish", "Pure White"],
    ["paint it white", "Pure White"],
    ["off-white finish", "Ivory"],
  ]) {
    const { next } = applyEdits(seed, localEdits(text));
    assert.ok(build(next).panels.every((p) => p.finish === expected));
  }
  assert.equal(
    applyEdits(seed, [{ op: "finish", value: "white" }]).next.finish,
    "Pure White",
  );
});
test("compound edits remain reversible and reject collisions", () => {
  const left = alter(seed, "drawer", "raa");
  const door = alter(left, "door", "rbb");
  const backed = alter(door, "back");
  const foot = alter(backed, "legs");
  const withShelf = alter(foot, "shelf", "rab");
  verify(withShelf);
  verify(alter(withShelf, "move", "r", 142));
  assert.throws(() => alter(withShelf, "move", "r", 1));
  assert.throws(() => alter(withShelf, "remove", "r"));
  assert.throws(() => alter(door, "divider", "raa"));
  assert.deepEqual(alter(left, "remove", "raa"), seed);
  assert.equal(build(seed).panels.length, 7);
});
test("local and model commands move the shelf and preserve the total height", () => {
  const text =
    "Add two extra storage compartments on the left and raise the middle shelf by 25 mm. Use a walnut finish, budget 900 rupees.";
  for (const edits of [
    localEdits(text),
    [
      { op: "divider", value: 2, where: "left" },
      { op: "shift", value: 25, where: "r" },
      { op: "budget", value: 900 },
      { op: "finish", value: "Walnut" },
    ],
  ]) {
    const { next } = applyEdits(seed, edits);
    assert.equal(next.h, 360);
    assert.equal(build(next).cells[0].offset, 187);
    assert.equal(build(next).panels.length, 9);
    assert.equal(next.budget, 900);
    assert.equal(next.finish, "Walnut");
  }
  assert.throws(() => applyEdits(seed, [{ op: "width", value: -70 }]));
  assert.throws(() => applyEdits(seed, [{ op: "unknown" }]));
});
test("proposed alternatives fit the inventory at the displayed price", () => {
  const low = { ...seed, budget: 20 };
  const options = alternatives(low, stock);
  assert.ok(options.length > 0);
  for (const candidate of options) {
    const r = result(candidate.spec, stock);
    assert.equal(r.fit, true);
    assert.equal(r.plan.price, candidate.plan.price);
    assert.ok(r.plan.price <= candidate.spec.budget);
  }
  assert.equal(low.budget, 20);
});
