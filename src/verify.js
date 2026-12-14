// KerfPact Verify | Apache-2.0 | no dependencies. All lengths are integer mm.
// Supply the caller's cut list and freshly read stock separately from the offer.
export function verifyProposal(
  p,
  plan,
  stock,
  objects = [],
  expected = [],
  now = Date.now(),
  checkedAt,
) {
  const tests = [];
  const check = (name, pass, detail) =>
    tests.push({ name, pass: !!pass, detail });
  const whole = (n) => Number.isSafeInteger(n) && n > 0;
  const separated = (a, b, k) =>
    a.x + a.w + k <= b.x ||
    b.x + b.w + k <= a.x ||
    a.y + a.h + k <= b.y ||
    b.y + b.h + k <= a.y;
  try {
    const needed = new Map();
    if (
      !Array.isArray(p.parts) ||
      !p.parts.length ||
      typeof p.rotate !== "boolean" ||
      !whole(p.thickness) ||
      !p.material ||
      (p.budget !== "" && (!Number.isSafeInteger(p.budget) || p.budget < 0)) ||
      p.parts.length > 26 ||
      !Number.isInteger(p.margin) ||
      p.margin < 0 ||
      !Number.isInteger(p.kerf) ||
      p.kerf < 0
    )
      throw Error();
    p.parts.forEach((r, i) => {
      if (![r.w, r.h, r.q].every(whole) || r.q > 150) throw Error();
      for (let j = 1; j <= r.q; j++)
        needed.set(String.fromCharCode(65 + i) + j, { ...r, i });
    });
    let supply = true,
      parts = true,
      bounds = true,
      gaps = true,
      cost = 0,
      area = 0,
      used = 0,
      count = 0;
    const seen = new Set();
    if (
      !Array.isArray(plan.pages) ||
      !plan.pages.length ||
      plan.pages.length > 150
    )
      throw Error();
    for (const { sheet, cuts, free } of plan.pages) {
      const key = sheet.shop + "/" + sheet.id;
      const records = stock.filter(
        (s) => s.shop === sheet.shop && s.id === sheet.id,
      );
      const real = records[0];
      if (
        !real ||
        records.length !== 1 ||
        seen.has(key) ||
        real.available !== true ||
        real.material !== p.material ||
        real.thickness !== p.thickness ||
        !whole(real.w) ||
        !whole(real.h) ||
        !Number.isSafeInteger(real.price) ||
        real.price < 0 ||
        !["w", "h", "price", "material", "thickness", "available"].every(
          (k) => real[k] === sheet[k],
        )
      )
        supply = false;
      seen.add(key);
      cost += real?.price ?? 0;
      area += sheet.w * sheet.h;
      if (
        !Array.isArray(cuts) ||
        !cuts.length ||
        cuts.length > 150 ||
        !Array.isArray(free) ||
        free.length > 301
      )
        throw Error();
      for (const r of cuts) {
        const req = needed.get(r.label);
        if (
          !req ||
          req.i !== r.i ||
          typeof r.turn !== "boolean" ||
          (r.turn && !p.rotate) ||
          r.w !== (r.turn ? req.h : req.w) ||
          r.h !== (r.turn ? req.w : req.h)
        )
          parts = false;
        needed.delete(r.label);
        used += r.w * r.h;
        count++;
      }
      const all = [...cuts, ...free];
      all.forEach((r, i) => {
        if (
          !whole(r.w) ||
          !whole(r.h) ||
          ![r.x, r.y].every(Number.isSafeInteger) ||
          r.x < p.margin ||
          r.y < p.margin ||
          r.x + r.w > sheet.w - p.margin ||
          r.y + r.h > sheet.h - p.margin
        )
          bounds = false;
        if (all.slice(0, i).some((other) => !separated(r, other, p.kerf)))
          gaps = false;
      });
    }
    check(
      "Inventory matches",
      supply,
      seen.size + (seen.size === 1 ? " sheet" : " distinct sheets"),
    );
    check(
      "Every part accounted for",
      parts &&
        !needed.size &&
        count === plan.placed &&
        plan.missing?.length === 0,
      count + " cuts",
    );
    check("Sheet boundaries", bounds, p.margin + " mm margin");
    check("Spacing and remaining pieces", gaps, p.kerf + " mm kerf");
    check(
      "Cost and budget",
      cost === plan.price && (p.budget === "" || cost <= p.budget),
      "₹" + cost,
    );
    check(
      "Area and yield",
      area === plan.area &&
        used === plan.used &&
        Number.isFinite(plan.utilization) &&
        Math.abs(plan.utilization - (100 * used) / area) < 0.001,
      used + " mm² used",
    );
    if (expected.length) {
      const ok =
        objects.length === expected.length &&
        expected.every((r, i) => {
          const o = objects[i];
          return (
            o &&
            !o.issue &&
            o.id === r.id &&
            o.kind === r.kind &&
            o.scale === 100 &&
            [o.w, o.h, o.d].every((v, k) => v === r.dims[k]) &&
            !!o.area?.group === r.drawer &&
            Math.abs(o.u) <= 100 &&
            Math.abs(o.v) <= 100 &&
            o.w <= o.area.W &&
            o.h <= o.area.H &&
            o.d <= o.area.D &&
            [o.x, o.y, o.z, o.u, o.v, o.area.W, o.area.D, o.area.H].every(
              Number.isFinite,
            ) &&
            [o.w, o.h, o.d].every(whole) &&
            o.y === o.area.y &&
            Math.abs(o.x - o.area.x) <= (o.area.W - o.w) / 2 + 1e-6 &&
            Math.abs(o.z - o.area.z) <= (o.area.D - o.d) / 2 + 1e-6 &&
            objects
              .slice(0, i)
              .every(
                (a) =>
                  Math.abs(a.x - o.x) >= (a.w + o.w) / 2 - 1e-6 ||
                  Math.abs(a.z - o.z) >= (a.d + o.d) / 2 - 1e-6 ||
                  a.y + a.h <= o.y ||
                  o.y + o.h <= a.y,
              )
          );
        });
      check(
        "Belongings fit",
        ok,
        expected.length +
          (expected.length === 1 ? " item" : " items") +
          " at full size",
      );
    }
    check(
      "Stock checked recently",
      Number.isFinite(checkedAt) &&
        now >= checkedAt &&
        now - checkedAt <= 120000,
      "2 minute validity",
    );
  } catch {
    check("Readable proposal", false, "Malformed or incomplete data");
  }
  return { ok: tests.length > 0 && tests.every((t) => t.pass), tests };
}
