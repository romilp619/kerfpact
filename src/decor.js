// Props use millimetres and normalized offsets across each usable surface.
export const catalog = {
  parcel: ["Custom item", 100, 100, 100],
  laptop: ["Laptop", 310, 215, 213],
  tablet: ["Tablet", 245, 9, 170],
  phone: ["Phone", 69, 9, 143],
  books: ["Books", 85, 144, 94],
  plant: ["Plant", 78, 120, 78],
  vase: ["Vase", 58, 116, 58],
  clock: ["Clock", 80, 85, 37],
  basket: ["Basket", 145, 88, 104],
  towels: ["Towels", 185, 92, 135],
  camera: ["Camera", 112, 70, 72],
  pens: ["Pencils", 42, 160, 42],
  notes: ["Notes", 62, 32, 62],
  ruler: ["Ruler", 29, 196, 13],
  frame: ["Photo", 92, 116, 34],
  mug: ["Mug", 101, 86, 76],
};
export const collections = {
  laptop: ["laptop", "tablet", "phone", "mug", "plant", "notes"],
  shelf: [
    "books",
    "plant",
    "clock",
    "basket",
    "frame",
    "vase",
    "camera",
    "mug",
  ],
  wall: ["frame", "plant", "clock", "books", "vase", "camera"],
  desk: ["pens", "ruler", "notes", "plant", "phone", "vase"],
  box: ["towels", "camera", "basket", "books", "tablet", "plant"],
};
export function surfaces(model) {
  const [w, h, d] = model.size;
  const result = [];
  if (["shelf", "laptop"].includes(model.id))
    result.push({
      path: "deck",
      name: model.id === "laptop" ? "Stand top" : "Top panel",
      x: 0,
      y: h / 2,
      z: 0,
      W: w,
      D: d,
      H: Infinity,
    });
  const lip = model.id === "wall" ? model.panels[0].dim[2] : 0;
  const bin = ["desk", "box"].includes(model.id);
  for (const [i, c] of model.cells
    .filter((c) => c.axis == null && !c.content)
    .entries()) {
    if (model.id === "laptop" && c.y === -h / 2) continue;
    result.push({
      path: c.path,
      name: (bin ? "Compartment " : "Opening ") + (i + 1),
      x: c.x + c.W / 2,
      y: c.y,
      z: c.z - lip / 2,
      W: c.W,
      D: c.depth - lip,
      H: bin || (lip && c.y + c.Y === h / 2) ? Infinity : c.Y,
    });
  }
  for (const [i, c] of model.cells.filter((c) => c.drawer).entries())
    result.push({ ...c.drawer, name: "Drawer " + (i + 1) });
  return result;
}
export function footprint(item) {
  const [w, h, d] = item.dims || catalog[item.kind].slice(1);
  return (item.turn % 2 ? [d, h, w] : [w, h, d]).map((n) =>
    Math.round((n * item.scale) / 100),
  );
}
export function layoutDecor(spec, model) {
  const areas = surfaces(model),
    out = [];
  for (const item of spec.decor || []) {
    const area = areas.find((s) => s.path === item.path);
    const [w, h, d] = footprint(item);
    const row = { ...item, area, w, h, d };
    if (!area) row.issue = "Choose another surface.";
    else if (area.W < w || area.H < h || area.D < d)
      row.issue = "Too large for this surface.";
    else {
      row.x = area.x + ((area.W - w) * item.u) / 200;
      row.y = area.y;
      row.z = area.z + ((area.D - d) * item.v) / 200;
      if (
        out.some(
          (q) =>
            !q.issue &&
            Math.abs(q.x - row.x) < (w + q.w) / 2 - 0.01 &&
            Math.abs(q.z - row.z) < (d + q.d) / 2 - 0.01 &&
            row.y < q.y + q.h &&
            q.y < row.y + h,
        )
      )
        row.issue = "Overlaps another object.";
    }
    out.push(row);
  }
  return out;
}
export function place(spec, model, item, preferred, exact = false) {
  const areas = surfaces(model).filter((s) =>
    exact ? s.path === preferred : !s.group || s.path === preferred,
  );
  areas.sort(
    (a, b) => Number(b.path === preferred) - Number(a.path === preferred),
  );
  for (const area of areas) {
    for (const turn of area.group
      ? [item.turn, (item.turn + 1) % 4]
      : [item.turn])
      for (const u of [0, -100, 100, -50, 50])
        for (const v of [0, -100, 100]) {
          const candidate = { ...item, turn, path: area.path, u, v };
          const decor = [
            ...(spec.decor || []).filter((p) => p.id !== item.id),
            candidate,
          ];
          if (!layoutDecor({ decor }, model).at(-1).issue) return decor;
        }
  }
  if (exact && areas[0]?.group)
    throw Error(
      "No space in this drawer at this size. Try a smaller scale or another drawer.",
    );
  throw Error(
    "No clear space at this size. Try a smaller object or a larger opening.",
  );
}
export function preset(spec, model) {
  const kinds = {
    shelf: ["books", "plant", "clock", "frame", "basket"],
    desk: ["pens", "ruler", "notes"],
    laptop: ["laptop"],
    wall: ["frame", "plant", "clock", "books"],
    box: ["towels", "camera"],
  }[spec.type];
  const stored = (spec.decor || []).filter((item) =>
    item.path.startsWith("drawer:"),
  );
  let decor = [...stored];
  const targets = surfaces(model).filter((s) => !s.group);
  for (const [i, kind] of kinds.entries()) {
    const path =
      targets[(i + (spec.type === "shelf" ? 1 : 0)) % targets.length]?.path;
    try {
      decor = place(
        { decor },
        model,
        { id: crypto.randomUUID(), kind, scale: 100, turn: 0 },
        path,
      );
    } catch {}
  }
  if (decor.length === stored.length)
    throw Error(
      "The full-size objects need a larger surface. Try a smaller scale.",
    );
  return decor;
}
