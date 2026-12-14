const base = new URL("./", import.meta.url);
const site = await (await fetch(new URL("site.json", base))).json();
const empty = { type: "object", properties: {}, additionalProperties: false };
export async function readStock() {
  const saved =
    localStorage.getItem("kerfpact-stock-" + site.id) ??
    localStorage.getItem("offcut-stock-" + site.id);
  return saved
    ? JSON.parse(saved)
    : await (await fetch(new URL("inventory.json", base))).json();
}
export function registerActions(actions) {
  if (site.id !== "kerfpact") {
    actions.register({
      name: "inventory",
      description:
        "Read the available offcuts. Prices are INR, dimensions are mm.",
      effect: "read",
      availability: location.pathname.endsWith("/bridge/action-bridge.html")
        ? "bridge"
        : "local-only",
      callerOrigins: ["*"],
      inputSchema: empty,
      execute: async () => ({
        shop: site.id,
        rows: (await readStock()).filter((s) => s.available),
      }),
    });
    actions.register({
      name: "quote",
      description:
        "Price candidate cut lists using available local stock. Send a JSON array of plans with parts [{w,h,q}], material, thickness, kerf, budget, margin 0 and rotate true.",
      effect: "read",
      availability: location.pathname.endsWith("/bridge/action-bridge.html")
        ? "bridge"
        : "local-only",
      callerOrigins: ["*"],
      inputSchema: {
        type: "object",
        properties: { brief: { type: "string", maxLength: 20000 } },
        required: ["brief"],
        additionalProperties: false,
      },
      execute: async ({ brief }) => {
        const { quote } = await import("./src/offers.js");
        const rows = (await readStock()).filter((s) => s.available);
        return { shop: site.id, quotes: quote(rows, JSON.parse(brief)) };
      },
    });
    return;
  }
  actions.register({
    name: "plan_state",
    description:
      "Read the current cut list, price and layout. No contact details.",
    effect: "read",
    inputSchema: empty,
    execute: () => window.kerfpactSummary(),
  });
  actions.register({
    name: "find_designs",
    description:
      "Check which project templates fit the current studio material, size, budget and inventory.",
    effect: "read",
    inputSchema: empty,
    execute: () => ({ designs: window.kerfpactIdeas() }),
  });
  const num = { type: "integer", minimum: 1, maximum: 10000 };
  actions.register({
    name: "draft_parts",
    description:
      "Stage a proposed list for manual review. Use millimetres. Does not apply the plan.",
    effect: "write",
    inputSchema: {
      type: "object",
      properties: {
        parts: {
          type: "array",
          items: {
            type: "object",
            properties: { w: num, h: num, q: num },
            required: ["w", "h", "q"],
            additionalProperties: false,
          },
        },
        material: {
          type: "string",
          enum: ["Birch plywood", "MDF", "Oak plywood", "Acrylic", "Plywood"],
        },
        thickness: { type: "integer", enum: [6, 9, 12, 18] },
        budget: { type: "integer", minimum: 0 },
      },
      required: ["parts"],
      additionalProperties: false,
    },
    execute: (args) => window.kerfpactDraft(args),
  });
}
