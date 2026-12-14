import {
  alter,
  build,
  chooseCell,
  finishes,
  componentNames,
} from "./furniture.js";
import { materials } from "./data.js";
export function describe(spec, selected) {
  const { w, h, d, thickness, material, budget, finish, type } = spec;
  return JSON.stringify({
    type,
    w,
    h,
    d,
    thickness,
    material,
    budget,
    finish,
    selected,
    layoutFormat: "path,kind,clearance from left or below,width,height",
    layout: build(spec).cells.map((c) => [
      c.path,
      c.axis === 1 ? "shelf" : c.axis === 0 ? "divider" : c.content || "empty",
      c.offset ?? null,
      c.W,
      c.Y,
    ]),
  }).slice(0, 1600);
}
export function localEdits(text) {
  const s = text
    .toLowerCase()
    .replace(/\boff[ -]?white\b/g, "ivory")
    .replace(/\b(?:pure[ -]?)?white\b/g, "pure white")
    .replace(/\bone\b/g, "1")
    .replace(/\btwo\b/g, "2")
    .replace(/\bthree\b/g, "3")
    .replace(/\bfour\b/g, "4");
  const edits = [];
  const where = [...s.matchAll(/\b(top|bottom|left|right|largest)\b/g)]
    .map((m) => m[1])
    .join(" ");
  for (const [op, re] of Object.entries({
    width: /width(?: to| of)?\s*(\d+)|(\d+)\s*(?:mm )?wide/,
    height: /height(?: to| of)?\s*(\d+)|(\d+)\s*(?:mm )?tall/,
    depth: /depth(?: to| of)?\s*(\d+)|(\d+)\s*(?:mm )?deep/,
    budget: /(?:under|budget|below)\s*(?:of |to )?₹?\s*(\d+)/,
    thickness: /(\d+)\s*mm thick/,
    kerf: /kerf\s*(?:of |to )?(\d+)/,
  })) {
    const m = s.match(re);
    if (m) edits.push({ op, value: +(m[1] || m[2]) });
  }
  for (const [op, values] of [
    ["finish", Object.keys(finishes)],
    ["material", materials],
  ]) {
    const value = values.find((k) => s.includes(k.toLowerCase()));
    if (value) edits.push({ op, value });
  }
  const relative = s.match(
    /(raise|lower|move)\s+(?:the )?(?:middle )?(shelf|divider)(?: (up|down|left|right))? by (\d+)/,
  );
  if (relative) {
    edits.push({
      op: "shift",
      value:
        Number(relative[4]) *
        (relative[1] === "lower" || ["down", "left"].includes(relative[3])
          ? -1
          : 1),
      where: relative[2] === "shelf" ? "shelf" : "divider",
    });
  }
  const move = s.match(/(?:move|raise|lower).*?to\s*(\d+)/);
  if (move) edits.push({ op: "move", value: +move[1], where });
  else
    for (const m of s
      .replace(relative?.[0] || "", "")
      .replace(/storage compartments/g, "compartments")
      .matchAll(
        /(?:(\d+)\s+)?(?:extra |more )?(shelve?s?|shelf|dividers?|drawers?|doors?|legs?|back panel|compartments?|storage)\b/g,
      )) {
      const op = m[2].startsWith("shel")
        ? "shelf"
        : m[2].startsWith("leg")
          ? "legs"
          : m[2] === "back panel"
            ? "back"
            : /compartment|storage/.test(m[2])
              ? "divider"
              : m[2].replace(/s$/, "");
      edits.push(
        /remove|delete/.test(s)
          ? { op: "remove", value: op, where }
          : { op, value: +m[1] || 1, where },
      );
    }
  return edits;
}
export function applyEdits(spec, edits, selected) {
  let next = spec;
  const changes = [];
  const dims = {
    width: "w",
    height: "h",
    depth: "d",
    thickness: "thickness",
    kerf: "kerf",
    budget: "budget",
  };
  if (!edits?.length)
    throw Error(
      "Try “add a shelf”, “width 600” or select a divider and say “move to 180 mm”.",
    );
  for (const { op, value, where = "" } of edits) {
    const model = build(next);
    if (Object.hasOwn(dims, op)) {
      if (value === "" || !Number.isInteger(+value))
        throw Error("Use whole numbers in millimetres or rupees.");
      next = { ...next, [dims[op]]: +value };
      changes.push(op + " " + value + (op === "budget" ? " INR" : " mm"));
    } else if (op === "material" || op === "finish") {
      const requested = String(value).trim().toLowerCase();
      const v = (op === "finish" ? Object.keys(finishes) : materials).find(
        (x) =>
          x.toLowerCase() ===
          (op === "finish" && requested === "white" ? "pure white" : requested),
      );
      if (!v) throw Error("Choose a listed " + op + ".");
      next = { ...next, [op]: v, ...(op === "finish" && { paint: {} }) };
      changes.push(v);
    } else if (op === "move" || op === "shift" || op === "remove") {
      if (
        op === "remove" &&
        ((value === "legs" && next.legs) || (value === "back" && next.back))
      )
        next = alter(next, value, null, value === "legs" ? 0 : false);
      else {
        const list = model.cells.filter((c) =>
          op !== "remove"
            ? c.axis != null &&
              (where !== "shelf" || c.axis === 1) &&
              (where !== "divider" || c.axis === 0)
            : (c.content ||
                (c.axis === 1 ? "shelf" : c.axis === 0 ? "divider" : null)) ===
              value,
        );
        const target =
          list.find((c) => c.path === where) ||
          list.find((c) => c.path === selected) ||
          list[0];
        if (!target) throw Error("Select the component to change first.");
        next = alter(
          next,
          op === "shift" ? "move" : op,
          target.path,
          op === "shift" ? target.offset + Number(value) : Number(value),
        );
      }
      changes.push(op + " " + value + (op !== "remove" ? " mm" : ""));
    } else if (Object.hasOwn(componentNames, op)) {
      const count = ["back", "legs"].includes(op) ? 1 : Number(value || 1);
      if (!Number.isInteger(count) || count < 1 || count > 6)
        throw Error("Add one to six components at a time.");
      for (let i = 0; i < count; i++) {
        const cell = chooseCell(
          build(next),
          i && /^r[ab]*$/.test(where) ? "largest" : where,
          /^r[ab]*$/.test(where) ? where : selected,
        );
        const path = !i && /^r[ab]*$/.test(where) ? where : cell?.path;
        next = alter(next, op, path);
      }
      changes.push("Add " + count + " × " + componentNames[op]);
    } else
      throw Error(
        "That edit is unsupported. Try adding a shelf or changing dimensions.",
      );
  }
  build(next);
  if (JSON.stringify(next) === JSON.stringify(spec))
    throw Error("This design already has those settings.");
  return { next, summary: changes.join(" · ") };
}
