import { geometry } from "./designs.js";
import { letter, materials, format } from "./data.js";
import { solve } from "./solver.js";
export const finishes = {
  Natural: "#ebc89a",
  Walnut: "#8c5439",
  Ebony: "#414040",
  Sage: "#99ad94",
  Clay: "#df8569",
  Ivory: "#faf6ec",
  "Pure White": "#ffffff",
};
const naturalColors = {
  "Oak plywood": "#b78c61",
  MDF: "#c39769",
  Acrylic: "#b6dee2",
};
export function finishColor(name, material) {
  if (typeof name === "string" && /^#[0-9a-f]{6}$/i.test(name)) return name;
  return name && name !== "Natural" && Object.hasOwn(finishes, name)
    ? finishes[name]
    : naturalColors[material] || finishes.Natural;
}
export const componentNames = {
  shelf: "Shelf",
  divider: "Divider",
  door: "Door",
  drawer: "Drawer",
  back: "Back panel",
  legs: "Legs",
};
export const components = {
  shelf: ["shelf", "divider", "door", "drawer", "back", "legs"],
  laptop: ["divider", "drawer", "door", "shelf"],
  wall: ["shelf", "divider", "door", "drawer"],
  box: ["divider", "legs"],
  desk: ["divider", "legs"],
};
const check = (ok, reason) => {
  if (!ok) throw Error(reason);
};
const split = (axis, ratio, a = {}, b = {}) => ({ axis, ratio, a, b });
export function startDesign(prefs) {
  const { type, scale, thickness: t } = prefs;
  const {
    size: [w, h, d],
  } = geometry(type, scale, t);
  const low = (w / 3 - 1.5 * t) / (w - 3 * t);
  const tree =
    type === "shelf"
      ? split(1, 0.5, split(0, low), split(0, 1 - low))
      : type === "desk"
        ? split(0, (w - 4 * t) / (3 * (w - 3 * t)), {}, split(0, 0.5))
        : type === "wall"
          ? split(1, (h / 2 - t) / (h - 2 * t))
          : {};
  return {
    ...prefs,
    w,
    h,
    d,
    tree,
    legs: 0,
    back: false,
    inset: 24,
    finish: "Natural",
    paint: {},
    kerf: 3,
  };
}
export function build(spec) {
  const { w, h, d, thickness: t, type, tree, legs, back, inset } = spec;
  check(
    [w, h, d].every((x) => Number.isInteger(x) && x >= 50 && x <= 2400),
    "Use whole dimensions from 50 to 2400 mm.",
  );
  check(
    [6, 9, 12, 18].includes(t) && materials.includes(spec.material),
    "Choose a supported material and thickness.",
  );
  check(
    Number.isInteger(legs) && legs >= 0 && legs <= 400,
    "Leg height must be between 0 and 400 mm.",
  );
  check(
    Number.isInteger(spec.kerf) && spec.kerf >= 0 && spec.kerf <= 15,
    "Kerf must be between 0 and 15 mm.",
  );
  check(
    spec.budget === "" ||
      (Number.isInteger(spec.budget) && spec.budget >= 0 && spec.budget <= 1e6),
    "Check the material budget.",
  );
  const base = geometry(type, 1, t),
    panels = [],
    parts = [],
    cells = [],
    steps = [];
  const openTop = ["box", "desk"].includes(type),
    wall = type === "wall",
    stand = type === "laptop";
  const floor = -h / 2 + legs,
    top = h / 2,
    H = h - legs,
    cy = legs / 2;
  function add(name, key, axis, pos, dim, group = key) {
    check(
      dim.every((n) => Number.isInteger(n) && n > 0),
      "The panels need more clearance. Increase the dimensions or reduce thickness.",
    );
    const [a, b] = dim.filter((_, i) => i !== axis);
    let i = parts.findIndex((r) => r.name === name && r.w === a && r.h === b);
    if (i < 0) {
      i = parts.length;
      parts.push({ name, w: a, h: b, q: 0 });
    }
    const label = letter(i) + ++parts[i].q;
    panels.push({
      name,
      key,
      axis,
      pos,
      dim,
      group,
      i,
      label,
      finish: spec.paint[key] || spec.finish,
    });
  }
  let lo = -w / 2 + t,
    bottom = floor + t,
    width = w - 2 * t,
    height = H - 2 * t,
    depth = d - (back ? t : 0),
    z = (back ? t : 0) / 2;
  if (openTop) {
    height = H - t;
    depth = d - 2 * t;
    add("Bottom", "base", 1, [0, floor + t / 2, 0], [w, t, d]);
    for (const s of [-1, 1]) {
      add(
        "Sides",
        "side" + s,
        0,
        [(s * (w - t)) / 2, cy + t / 2, 0],
        [t, height, d],
      );
      add(
        "Front & back",
        "end" + s,
        2,
        [0, cy + t / 2, (s * (d - t)) / 2],
        [width, height, t],
      );
    }
    steps.push(
      "Set the ends on the base and fit the front and rear walls between them.",
    );
  } else if (stand) {
    check(
      Number.isInteger(inset) && inset >= 0 && w - 2 * (inset + t) >= 40,
      "Reduce the support inset or widen the deck.",
    );
    lo += inset;
    width -= 2 * inset;
    bottom = floor;
    height = H - t;
    z = t / 2;
    depth = d - t;
    add("Deck", "deck", 1, [0, top - t / 2, 0], [w, t, d]);
    for (const s of [-1, 1])
      add(
        "Supports",
        "side" + s,
        0,
        [s * ((w - t) / 2 - inset), -t / 2, 0],
        [t, height, d],
      );
    add("Brace", "brace", 2, [0, -t / 2, -(d - t) / 2], [width, height, t]);
    steps.push(
      "Inset both supports " +
        inset +
        " mm from the deck ends. Fit the brace flush with their rear edges.",
    );
  } else if (wall) {
    lo = -w / 2;
    width = w;
    height = H - t;
    depth = d - t;
    z = t / 2;
    add("Back", "back", 2, [0, 0, -(d - t) / 2], [w, h, t]);
    add("Shelves", "base", 1, [0, floor + t / 2, z], [w, t, depth]);
    add("Retaining lips", "lip", 2, [0, bottom + 17, (d - t) / 2], [w, 34, t]);
    steps.push(
      "Attach the bottom shelf and lip to the back. Confirm wall mounting separately.",
    );
  } else {
    for (const s of [-1, 1])
      add(
        "Top & base",
        s < 0 ? "base" : "top",
        1,
        [0, cy + (s * (H - t)) / 2, z],
        [w, t, depth],
      );
    for (const s of [-1, 1])
      add(
        "Sides",
        "side" + s,
        0,
        [(s * (w - t)) / 2, cy, z],
        [t, H - 2 * t, depth],
      );
    steps.push(
      "Join the sides between the top and bottom panels. Check that the frame is square.",
    );
    if (back) {
      add("Back", "back", 2, [0, cy, -(d - t) / 2], [w, H, t]);
      steps.push("Fit the back over the rear edges of the case.");
    }
  }
  if (legs) {
    check(
      d >= 100 && w >= 100 && legs >= 20,
      "Legs need at least 100 mm width and depth, and 20 mm height.",
    );
    for (const s of [-1, 1])
      for (const f of [-1, 1])
        add(
          "Legs",
          "foot" + s + f,
          0,
          [
            s * (w / 2 - t / 2 - 10),
            -h / 2 + legs / 2,
            f * (depth / 2 - 23) + (back ? t / 2 : 0),
          ],
          [t, legs, 42],
          "legs",
        );
    steps.push(
      "Fit four legs below the base, inset 10 mm from each end. Verify stability and reinforcement.",
    );
  }
  check(depth >= 25, "The interior needs at least 25 mm depth.");
  const min = wall ? 40 : openTop ? 12 : 24;
  function walk(node, path, x, y, W, Y) {
    check(
      W >= min && Y >= min,
      "An opening is too small. Allow at least " + min + " mm per compartment.",
    );
    check(
      path.length <= 14 && cells.length < 45,
      "Divide a different opening or remove another component first.",
    );
    const cell = {
      path,
      x,
      y,
      W,
      Y,
      axis: node.axis,
      content: node.content,
      depth,
      z,
    };
    cells.push(cell);
    const X = x + W / 2,
      B = y + Y / 2;
    if (node.axis != null) {
      const a = node.axis,
        span = (a ? Y : W) - t,
        n = Math.round(span * node.ratio);
      cell.offset = n;
      cell.span = span;
      if (a === 0) {
        const D = wall ? depth - t : depth;
        add(
          "Dividers",
          path,
          0,
          [x + n + t / 2, B, z - (wall ? t / 2 : 0)],
          [t, Y, D],
        );
        steps.push(
          "Fit divider " +
            panels.at(-1).label +
            " with " +
            n +
            " mm clear on its left in the opening.",
        );
        walk(node.a, path + "a", x, y, n, Y);
        walk(node.b, path + "b", x + n + t, y, span - n, Y);
      } else {
        add("Shelves", path, 1, [X, y + n + t / 2, z], [W, t, depth]);
        steps.push(
          "Fit shelf " +
            panels.at(-1).label +
            " with " +
            n +
            " mm clearance below in its opening.",
        );
        if (wall)
          add(
            "Retaining lips",
            path + "lip",
            2,
            [X, y + n + t + 17, (d - t) / 2],
            [W, 34, t],
            path,
          );
        walk(node.a, path + "a", x, y, W, n);
        walk(node.b, path + "b", x, y + n + t, W, span - n);
      }
      return;
    }
    const pad = wall ? 36 : 0,
      L = Y - pad,
      my = B + pad / 2;
    if (node.content === "door") {
      check(
        W >= 44 && L >= 44,
        "Choose an opening at least 44 mm wide and high above any lip.",
      );
      add("Doors", path, 2, [X, my, (d - t) / 2], [W - 4, L - 4, t]);
      steps.push(
        "Fit the inset door with a 2 mm reveal. Select hinges for the material and available clearance.",
      );
    } else if (node.content === "drawer") {
      const A = W - 6,
        D = depth - 5,
        R = L - 6;
      check(
        A > 2 * t + 15 && D > 2 * t + 20 && R > t + 15,
        "Choose a larger compartment for the drawer.",
      );
      // Clear volume above the drawer floor, inside its four walls.
      cell.drawer = {
        path: "drawer:" + path,
        group: path,
        x: X,
        y: y + pad + 3 + t,
        z: z + 1.5,
        W: A - 2 * t,
        D: D - 2 * t,
        H: R - t,
        travel: D * 0.9,
      };
      add(
        "Drawer base",
        path + "base",
        1,
        [X, y + pad + 3 + t / 2, z + 1.5],
        [A, t, D],
        path,
      );
      for (const s of [-1, 1]) {
        add(
          "Drawer sides",
          path + "side" + s,
          0,
          [X + (s * (A - t)) / 2, my + t / 2, z + 1.5],
          [t, R - t, D],
          path,
        );
        add(
          "Drawer ends",
          s === 1 ? path : path + "rear",
          2,
          [X, my + t / 2, z + 1.5 + (s * (D - t)) / 2],
          [A - 2 * t, R - t, t],
          path,
        );
      }
      steps.push(
        "Fit drawer sides on the base and ends between the sides. Check the 3 mm side gaps and size runners separately.",
      );
    }
  }
  walk(tree, "r", lo, bottom, width, height);
  check(
    parts.length <= 26,
    "This design exceeds 26 distinct cuts. Remove a component or align equal openings.",
  );
  for (const [i, p] of panels.entries())
    for (const q of panels.slice(0, i))
      check(
        p.pos.some(
          (v, k) => 2 * Math.abs(v - q.pos[k]) >= p.dim[k] + q.dim[k] - 1e-5,
        ),
        "Panels overlap. Change the spacing.",
      );
  return { ...base, panels, parts, cells, size: [w, h, d], steps };
}
export function result(spec, stock) {
  const model = build(spec);
  const { material, thickness, kerf, budget } = spec;
  const p = {
    material,
    thickness,
    kerf,
    budget,
    margin: 0,
    rotate: true,
    parts: model.parts,
  };
  const plan = solve(p, stock);
  return { model, plan, p, fit: plan.missing.length === 0, spec };
}
export const leaves = (model) =>
  model.cells.filter((c) => c.axis == null && !c.content);
export function chooseCell(model, where = "", selected) {
  const cells = leaves(model);
  if (!where || where === "selected") {
    const match = cells.find((c) => c.path === selected);
    if (match) return match;
  }
  const [w, h] = model.size;
  const score = (c) =>
    ((c.W * c.Y) / (w * h)) * 3 +
    (where.includes("left")
      ? (-(c.x + c.W / 2) * 4) / w
      : where.includes("right")
        ? ((c.x + c.W / 2) * 4) / w
        : 0) +
    (where.includes("top")
      ? ((c.y + c.Y / 2) * 4) / h
      : where.includes("bottom")
        ? (-(c.y + c.Y / 2) * 4) / h
        : 0);
  return cells.sort((a, b) => score(b) - score(a))[0];
}
export function alter(spec, action, path, value) {
  const next = structuredClone(spec);
  if (action === "legs")
    next.legs = value ?? Math.min(60, Math.floor(spec.h * 0.22));
  else if (action === "back") next.back = value ?? true;
  else {
    const cell = build(spec).cells.find((c) => c.path === path);
    check(cell, "Choose a compartment first.");
    let node = next.tree;
    for (const ch of path.slice(1)) node = node[ch];
    if (action === "remove") {
      check(node.content || node.axis != null, "Select a removable component.");
      check(
        !node.a?.content &&
          !node.b?.content &&
          node.a?.axis == null &&
          node.b?.axis == null,
        "Remove the components inside this split first.",
      );
      for (const k of Object.keys(node)) delete node[k];
      for (const k in next.paint) if (k.startsWith(path)) delete next.paint[k];
    } else if (action === "move") {
      check(cell.axis != null, "Select a shelf or divider to move.");
      node.ratio = value / cell.span;
    } else {
      check(
        components[spec.type].includes(action),
        "This component is unavailable for this template.",
      );
      check(
        !node.content && node.axis == null,
        "Choose an empty opening first.",
      );
      if (action === "shelf" || action === "divider")
        Object.assign(node, split(action === "shelf" ? 1 : 0, 0.5));
      else node.content = action;
    }
  }
  build(next);
  return next;
}
export function alternatives(spec, stock) {
  const options = [],
    current = result(spec, stock);
  const test = (what, candidate) => {
    try {
      const r = result(candidate, stock);
      if (
        r.fit &&
        (!current.fit ||
          r.plan.price < current.plan.price ||
          (r.plan.price === current.plan.price &&
            r.plan.utilization > current.plan.utilization + 0.1))
      ) {
        options.push({ ...r, what });
        return true;
      }
    } catch {}
  };
  const equal = structuredClone(spec);
  function align(n) {
    if (n.axis != null) {
      n.ratio = 0.5;
      align(n.a);
      align(n.b);
    }
  }
  align(equal.tree);
  test("Center all partitions", equal);
  for (const [k, label] of [
    ["d", "depth"],
    ["w", "width"],
    ["h", "height"],
  ]) {
    for (const step of [
      ...new Set([
        5,
        10,
        15,
        20,
        Math.round(spec[k] * 0.12),
        Math.round(spec[k] * 0.2),
      ]),
    ].sort((a, b) => a - b))
      if (
        test("Reduce " + label + " by " + step + " mm", {
          ...spec,
          [k]: spec[k] - step,
        })
      )
        break;
  }
  for (const material of materials)
    if (material !== spec.material)
      test("Switch to " + material, { ...spec, material });
  if (!current.fit && spec.budget !== "") {
    const r = result({ ...spec, budget: "" }, stock);
    if (r.fit)
      options.push({
        ...r,
        spec: { ...spec, budget: r.plan.price },
        what: "Raise budget to " + format(r.plan.price),
      });
  }
  return options.sort(
    (a, b) =>
      a.plan.price - b.plan.price || b.plan.utilization - a.plan.utilization,
  );
}
