import { startDesign, build } from "./furniture.js";
import { catalog, layoutDecor } from "./decor.js";
import { verifyProposal } from "./verify.js";
import { quote } from "./offers.js";
import { materials, shops } from "./data.js";

export function item(kind, dims, drawer = kind === "phone", name) {
  return {
    id: crypto.randomUUID(),
    kind,
    dims: dims || catalog[kind].slice(1),
    drawer,
    name: name || catalog[kind][0],
  };
}
export function initialBrief() {
  return {
    items: ["books", "camera", "phone"].map((k) => item(k)),
    material: materials[0],
    thickness: 12,
    budget: 800,
    kerf: 3,
    limit: 800,
  };
}
export function designsFor(b) {
  const { items, material, thickness: t, budget, kerf, limit } = b;
  if (
    !items.length ||
    items.length > 8 ||
    items.some(
      (o) =>
        !catalog[o.kind] ||
        o.dims.length !== 3 ||
        o.dims.some((n) => !Number.isInteger(n) || n < 1 || n > 1800),
    )
  )
    throw Error("Use 1–8 items with whole dimensions from 1 to 1800 mm.");
  if (
    !Number.isInteger(limit) ||
    limit < 100 ||
    limit > 2400 ||
    !Number.isInteger(budget) ||
    budget < 0 ||
    !Number.isInteger(kerf) ||
    kerf < 0 ||
    kerf > 100
  )
    throw Error("Check your width, budget and kerf.");
  const stored = items.filter((o) => o.drawer),
    exposed = items
      .filter((o) => !o.drawer)
      .sort((a, b) => b.dims[1] - a.dims[1]);
  const candidates = [];
  // Generate low, divided and vertical storage. Each row has a fixed clear height.
  for (const [cols, pad] of [
    [8, 12],
    [2, 8],
    [1, 8],
    [8, 4],
    [2, 4],
    [1, 4],
  ]) {
    const chunks = (list) =>
      Array.from({ length: Math.ceil(list.length / cols) }, (_, i) =>
        list.slice(i * cols, (i + 1) * cols),
      );
    const rows = [...chunks(stored), ...chunks(exposed)].map((list) => {
      const drawer = list[0].drawer;
      const width =
        list.reduce((n, o) => n + o.dims[0], 0) + pad * (list.length + 1);
      return {
        list,
        drawer,
        width,
        w: width + (drawer ? 6 + 2 * t : 0),
        h: Math.max(
          45,
          ...list.map((o) => o.dims[1] + 2 * pad + (drawer ? t + 6 : 0)),
        ),
        d: Math.max(
          ...list.map((o) => o.dims[2] + 2 * pad + (drawer ? 5 + 2 * t : 0)),
        ),
      };
    });
    const w = Math.max(100, 2 * t + Math.max(...rows.map((r) => r.w))),
      d = Math.max(80, ...rows.map((r) => r.d)),
      h = rows.reduce((s, r) => s + t + r.h, t);
    if (
      w > limit ||
      h > 2400 ||
      d > 2400 ||
      candidates.some((c) => c.spec.w === w && c.spec.h === h && c.spec.d === d)
    )
      continue;
    function branch(i, H) {
      const r = rows[i],
        leaf = r.drawer ? { content: "drawer" } : {};
      return i === rows.length - 1
        ? leaf
        : {
            axis: 1,
            ratio: r.h / (H - t),
            a: leaf,
            b: branch(i + 1, H - t - r.h),
          };
    }
    const spec = {
      ...startDesign({
        type: "shelf",
        scale: 1,
        material,
        thickness: t,
        budget,
      }),
      w,
      h,
      d,
      kerf,
      tree: branch(0, h - 2 * t),
      decor: [],
    };
    let model;
    try {
      model = build(spec);
    } catch {
      continue;
    }
    rows.forEach((r, i) => {
      const path = "r" + "b".repeat(i) + (i < rows.length - 1 ? "a" : "");
      const c = model.cells.find((q) => q.path === path),
        surface = c.drawer || c;
      let x = (surface.W - r.width) / 2 + pad;
      for (const obj of r.list) {
        const u =
          (200 * (x + obj.dims[0] / 2 - surface.W / 2)) /
          (surface.W - obj.dims[0]);
        spec.decor.push({
          ...obj,
          path: surface.path,
          u,
          v: 0,
          turn: 0,
          scale: 100,
        });
        x += pad + obj.dims[0];
      }
    });
    spec.decor.sort(
      (a, c) =>
        items.indexOf(items.find((x) => x.id === a.id)) -
        items.indexOf(items.find((x) => x.id === c.id)),
    );
    const objects = layoutDecor(spec, model);
    if (objects.some((q) => q.issue)) continue;
    const p = {
      material,
      thickness: t,
      budget,
      kerf,
      margin: 0,
      rotate: true,
      parts: model.parts.map(({ w, h, q }) => ({ w, h, q })),
    };
    candidates.push({
      name:
        (rows.length === 1
          ? "Single"
          : rows.length === 2
            ? "Low"
            : rows.length + " tiers") +
        " · " +
        (pad === 4 ? "Compact" : pad === 8 ? "Standard" : "Roomy"),
      spec,
      model,
      objects,
      p,
    });
  }
  if (!candidates.length)
    throw Error(
      "No layout fits those limits. Allow more width or split the items between two units.",
    );
  return candidates;
}
export function checked(b, designs, peers) {
  const offers = [],
    rejected = [];
  // Network arrival order must never change layout selection or invalidate an approval.
  const ordered = [...peers].sort((a, b) => a.shop.localeCompare(b.shop));
  const all = ordered.flatMap((p) => p.rows);
  const now = Date.now();
  const multi =
    peers.length > 1
      ? quote(
          all,
          designs.map((d) => d.p),
        ).filter((o) => new Set(o.plan.pages.map((q) => q.sheet.shop)).size > 1)
      : [];
  for (const peer of [
    ...ordered,
    {
      shop: "joint",
      rows: all,
      quotes: multi,
      at: Math.min(...peers.map((r) => r.at)),
    },
  ]) {
    for (const proposal of peer.quotes) {
      const { index, plan } = proposal || {},
        c = Number.isInteger(index) ? designs[index] : undefined;
      const receipt = verifyProposal(
        c?.p,
        plan,
        peer.rows,
        c?.objects,
        b.items,
        now,
        peer.at,
      );
      if (!receipt.ok) {
        rejected.push({ shop: peer.shop, receipt });
        continue;
      }
      const sources = [...new Set(plan.pages.map((p) => p.sheet.shop))];
      const names = sources.map(
        (id) => shops.find((s) => s.id === id)?.name || id,
      );
      const key = peer.shop + "-" + index;
      offers.push({
        ...c,
        index,
        key,
        plan,
        receipt,
        at: peer.at,
        stock: peer.rows,
        shops: sources,
        title: names.join(" + "),
        signature: JSON.stringify([
          key,
          plan.price,
          plan.pages.map((p) => [
            p.sheet.shop,
            p.sheet.id,
            p.sheet.w,
            p.sheet.h,
            p.sheet.price,
            p.cuts,
            p.free,
          ]),
        ]),
      });
    }
  }
  return { offers, rejected };
}
export function ranked(offers, mode, ideal) {
  const score = (o) =>
    mode === "Least waste"
      ? o.plan.area - o.plan.used
      : mode === "Fewest pickups"
        ? o.shops.length
        : mode === "Closest size"
          ? o.model.size.reduce((n, x, i) => n + Math.abs(x - ideal[i]), 0)
          : o.plan.price;
  return [...offers].sort(
    (a, b) =>
      score(a) - score(b) ||
      a.plan.price - b.plan.price ||
      b.plan.utilization - a.plan.utilization,
  );
}
