import { solve } from "./solver.js";
import { letter } from "./data.js";
// XYZ = width, height, depth. Every visible board contributes exactly one cut.
export const designs = [
  {
    id: "shelf",
    name: "Bookshelf",
    size: [540, 360, 190],
    steps: [
      "Join the two sides between the top and bottom panels, flush at the rear.",
      "Centre the middle shelf between the sides. Check that both openings have equal height.",
      "Fit the lower divider at one third of the width and the upper at two thirds. Check the case for square.",
    ],
  },
  {
    id: "laptop",
    name: "Laptop stand",
    size: [380, 105, 245],
    steps: [
      "Align the two supports 24 mm in from the ends of the deck.",
      "Fit the rear brace between the supports, flush with their back edges.",
      "Secure the deck and check that both feet sit flat.",
    ],
  },
  {
    id: "desk",
    name: "Desk organizer",
    size: [270, 102, 125],
    steps: [
      "Place the sides on the base along its short edges.",
      "Fit the front and rear walls between them.",
      "Divide the inside into three equal bays using the two partitions.",
    ],
  },
  {
    id: "box",
    name: "Storage box",
    size: [360, 210, 240],
    steps: [
      "Align the end panels over the short edges of the bottom.",
      "Join the front and rear between those panels. Check both diagonals.",
      "Secure the walls to the bottom. This design has an open top.",
    ],
  },
  {
    id: "wall",
    name: "Wall organizer",
    size: [440, 320, 115],
    steps: [
      "Lay the back flat. Mark the bottom edge and the midpoint.",
      "Align both shelves with these marks and fit their retaining lips.",
      "Secure the shelves from the rear. Choose mounting hardware suitable for the wall separately.",
    ],
  },
];
export const sizes = ["Compact", "Standard", "Wide"];
export function geometry(type, scale, t) {
  const design = designs.find((d) => d.id === type);
  const [w, raw, d] = design.size.map((n, i) =>
    Math.round(n * [0.76, 1, i === 0 ? 1.28 : 1.1][scale]),
  );
  const h = type === "shelf" ? Math.round((raw - 3 * t) / 2) * 2 + 3 * t : raw;
  const panels = [],
    parts = [];
  function add(name, x, y, z, a, b, c, axis) {
    const pair = [a, b, c].filter((_, i) => i !== axis);
    const item = parts.find((r) => r.name === name);
    if (!item) parts.push({ name, w: pair[0], h: pair[1], q: 1 });
    else item.q++;
    const i = parts.findIndex((r) => r.name === name);
    panels.push({
      name,
      label: letter(i) + parts[i].q,
      i,
      axis,
      pos: [x, y, z],
      dim: [a, b, c],
    });
  }
  const side = (name, x, y, z, height, depth) =>
    add(name, x, y, z, t, height, depth, 0);
  if (type === "shelf") {
    for (const sign of [-1, 1])
      add("Top & base", 0, (sign * (h - t)) / 2, 0, w, t, d, 1);
    for (const sign of [-1, 1])
      side("Sides", (sign * (w - t)) / 2, 0, 0, h - 2 * t, d);
    add("Middle shelf", 0, 0, 0, w - 2 * t, t, d, 1);
    for (const sign of [-1, 1])
      side(
        "Dividers",
        (sign * w) / 6,
        (sign * (h - t)) / 4,
        0,
        (h - 3 * t) / 2,
        d,
      );
  } else if (type === "laptop") {
    add("Deck", 0, (h - t) / 2, 0, w, t, d, 1);
    for (const sign of [-1, 1])
      side("Supports", sign * ((w - t) / 2 - 24), -t / 2, 0, h - t, d);
    add("Brace", 0, -t / 2, -(d - t) / 2, w - 48 - 2 * t, h - t, t, 2);
  } else if (type === "wall") {
    add("Back", 0, 0, -(d - t) / 2, w, h, t, 2);
    for (const y of [-h / 2, 0]) {
      add("Shelves", 0, y + t / 2, t / 2, w, t, d - t, 1);
      add("Retaining lips", 0, y + t + 17, (d - t) / 2, w, 34, t, 2);
    }
  } else {
    add("Bottom", 0, -(h - t) / 2, 0, w, t, d, 1);
    for (const sign of [-1, 1]) {
      side("Sides", (sign * (w - t)) / 2, t / 2, 0, h - t, d);
      add(
        "Front & back",
        0,
        t / 2,
        (sign * (d - t)) / 2,
        w - 2 * t,
        h - t,
        t,
        2,
      );
    }
    if (type === "desk")
      for (const sign of [-1, 1])
        side("Partitions", (sign * (w - t)) / 6, t / 2, 0, h - t, d - 2 * t);
  }
  return { ...design, size: [w, h, d], panels, parts };
}
export function matches({ type, scale, thickness, material, budget }, stock) {
  const model = geometry(type, scale, thickness);
  const p = {
    material,
    thickness,
    kerf: 3,
    margin: 0,
    rotate: true,
    budget,
    parts: model.parts,
  };
  const plan = solve(p, stock);
  return { model, p, plan, fit: !plan.missing.length };
}
export const benchmark = {
  name: "Puretree Timber",
  url: "https://puretreetimber.com/product/41451",
  id: "18348",
  w: 454,
  h: 415,
  thickness: 12,
  material: "Birch plywood",
  available: true,
  shop: "benchmark",
  price: 0,
};
