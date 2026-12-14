// All planar dimensions are in millimetres. Each pass partitions unused space
// with guillotine cuts, charging the blade width only between pieces.
import { letter } from "./data.js";
export const total = (p) => p.parts.reduce((n, r) => n + Number(r.q), 0);
const area = (r) => r.w * r.h;
export function problem(p) {
  if (
    !p.parts.length ||
    p.parts.length > 26 ||
    p.parts.some(
      (r) =>
        ![r.w, r.h, r.q].every(
          (n) => Number.isInteger(n) && n > 0 && n <= 10000,
        ),
    )
  )
    return "Enter positive whole dimensions and quantities for each part.";
  if (total(p) > 150) return "Limit this plan to 150 pieces.";
  if (
    ![p.kerf, p.margin].every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
  )
    return "Kerf and edge margin must be 0–100 mm.";
  if (p.budget !== "" && (!Number.isInteger(p.budget) || p.budget < 0))
    return "Enter a non-negative budget in rupees.";
}
function pack(sheet, items, p, vertical, rotateFirst) {
  const k = p.kerf,
    m = p.margin,
    free = [{ x: m, y: m, w: sheet.w - 2 * m, h: sheet.h - 2 * m }],
    cuts = [],
    left = [];
  for (const part of items) {
    let best;
    for (let index = 0; index < free.length; index++) {
      const r = free[index];
      for (const turn of p.rotate && part.w !== part.h
        ? rotateFirst
          ? [true, false]
          : [false, true]
        : [false]) {
        const w = turn ? part.h : part.w,
          h = turn ? part.w : part.h;
        if (w > r.w || h > r.h) continue;
        const score = (r.y * 10001 + r.x) * 10 + (turn !== rotateFirst ? 1 : 0);
        if (!best || score < best.score) best = { index, w, h, turn, score };
      }
    }
    if (!best) {
      left.push(part);
      continue;
    }
    const { index, w, h, turn } = best;
    const [{ x, y, w: W, h: H }] = free.splice(index, 1);
    cuts.push({ ...part, x, y, w, h, turn });
    const side = vertical === 2 ? W - w > H - h : vertical;
    if (W > w + k)
      free.push({ x: x + w + k, y, w: W - w - k, h: side ? H : h });
    if (H > h + k)
      free.push({ x, y: y + h + k, w: side ? w : W, h: H - h - k });
  }
  return { sheet, cuts, free, left, used: cuts.reduce((a, r) => a + area(r), 0) };
}
export function solve(p, inventory) {
  const error = problem(p);
  if (error) throw Error(error);
  const items = p.parts.flatMap((r, i) =>
    Array.from({ length: r.q }, (_, j) => ({
      w: r.w,
      h: r.h,
      i,
      label: letter(i) + (j + 1),
    })),
  );
  const stock = inventory.filter(
    (s) =>
      s.available && s.material === p.material && s.thickness === p.thickness,
  );
  let best = { pages: [], missing: items, price: 0, used: 0, area: 0 };
  const better = (a, b) =>
    a.missing.length !== b.missing.length
      ? a.missing.length < b.missing.length
      : a.used !== b.used
        ? a.used > b.used
        : a.price !== b.price
          ? a.price < b.price
          : a.pages.length !== b.pages.length
            ? a.pages.length < b.pages.length
            : a.area < b.area;
  // Explore every starting stock item. Try several orderings and cut directions.
  const large = items.length * stock.length > 1000;
  for (const order of large ? [area] : [area, (r) => r.w, (r) => r.h]) {
    const sorted = [...items].sort((a, b) => order(b) - order(a));
    for (const dir of [0, 1, 2])
      for (const rotateFirst of p.rotate ? [false, true] : [false]) {
        const options = stock
          .map((s) => pack(s, sorted, p, dir, rotateFirst))
          .filter((a) => a.cuts.length);
        for (const first of options) {
          const plan = {
            pages: [],
            missing: sorted,
            price: 0,
            area: 0,
            used: 0,
          };
          let next = first;
          while (next && next.cuts.length) {
            const { sheet, cuts, free, left, used } = next;
            if (p.budget !== "" && plan.price + sheet.price > p.budget) break;
            plan.pages.push({ sheet, cuts, free, used });
            plan.price += sheet.price;
            plan.used += used;
            plan.area += area(sheet);
            plan.missing = left;
            if (!left.length) break;
            next = stock
              .filter(
                (s) =>
                  !plan.pages.some((page) => page.sheet.id === s.id) &&
                  (p.budget === "" || s.price + plan.price <= p.budget),
              )
              .map((s) => pack(s, left, p, dir, rotateFirst))
              .filter((o) => o.cuts.length)
              .sort(
                (a, b) =>
                  a.sheet.price / a.cuts.length -
                    b.sheet.price / b.cuts.length || b.used - a.used,
              )[0];
          }
          if (better(plan, best)) best = plan;
        }
      }
  }
  return {
    ...best,
    utilization: best.area ? (100 * best.used) / best.area : 0,
    placed: items.length - best.missing.length,
  };
}
export function alternative(p, inventory) {
  if (p.parts.length > 5 || total(p) > 50) return;
  for (let delta = 1; delta <= 5; delta++)
    for (let i = 0; i < p.parts.length; i++)
      for (const field of ["w", "h"]) {
        const value = p.parts[i][field] - delta;
        if (value < 1) continue;
        const next = {
          ...p,
          parts: p.parts.map((r, j) =>
            j === i ? { ...r, [field]: value } : r,
          ),
        };
        const alt = solve(next, inventory);
        if (!alt.missing.length)
          return {
            next,
            alt,
            text:
              "Reduce " +
              letter(i) +
              " " +
              (field === "w" ? "width" : "height") +
              " by " +
              delta +
              " mm to " +
              value +
              " mm.",
          };
      }
}
