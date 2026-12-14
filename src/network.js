import { shops, validInventory, materials } from "./data.js";
import { problem } from "./solver.js";
export function parseBrief(text) {
  const parts = [
    ...text.matchAll(
      /(?:(\d+)\s*(?:pieces?|panels?|signs?|boards?|of|at|@|x|×)?\s+)?(\d+)\s*(?:mm)?\s*[x×]\s*(\d+)\s*(?:mm)?(?:\s*(?:qty|x|×)\s*(\d+))?/gi,
    ),
  ].map((m) => ({ w: +m[2], h: +m[3], q: +(m[4] || m[1] || 1) }));
  const material =
    materials.find((m) =>
      text.toLowerCase().includes(m.split(" ")[0].toLowerCase()),
    ) || (/plywood/i.test(text) ? materials[0] : undefined);
  const thickness = text
    .replace(/\d+\s*(?:mm)?\s*[x×]\s*\d+\s*(?:mm)?/gi, "")
    .match(/\b(6|9|12|18)\s*mm\b/i)?.[1];
  const budget = text.match(/(?:₹|INR|budget(?: of)?|under)\s*([\d,]+)/i)?.[1];
  return {
    parts,
    ...(material && { material }),
    ...(thickness && { thickness: +thickness }),
    ...(budget && { budget: +budget.replaceAll(",", "") }),
  };
}
// A small domain-specific tool selector for the published browser router.
// All invocations still pass through the reference runtime and action registry.
function localModel({ messages, tools, signal }, network, receive, bidding) {
  signal?.throwIfAborted();
  const ask = messages.findLast((m) => m.role === "user").content;
  const results = messages.filter((m) => m.role === "tool");
  const names = tools.map((t) => t.function.name);
  const reply = (content, toolCalls = []) => ({
    content,
    toolCalls,
    finishReason: toolCalls.length ? "tool_calls" : "stop",
    model: "kerfpact-local-v1",
  });
  const call = (name, args = { request: ask }) => ({
    id: crypto.randomUUID(),
    type: "function",
    function: { name, arguments: JSON.stringify(args) },
  });
  const read = (r) => {
    try {
      return JSON.parse(r.content);
    } catch {
      return { error: r.content };
    }
  };
  if (results.length) {
    const first = read(results[0]);
    if (bidding && results.some((r) => r.name === "website_quote")) {
      const stock = read(results.find((r) => r.name === "website_inventory"));
      const bid = read(results.find((r) => r.name === "website_quote"));
      const { shop, rows } = stock.result || {};
      if (
        stock.status !== "succeeded" ||
        bid.status !== "succeeded" ||
        network !== shop + "_stock" ||
        bid.result?.shop !== shop ||
        !validInventory(rows, shop) ||
        !Array.isArray(bid.result?.quotes)
      )
        throw Error("Incomplete workshop response from " + network);
      receive(shop, rows, bid.result.quotes);
      return reply(shop + " returned " + bid.result.quotes.length + " offers.");
    }
    if (results[0].name === "website_find_designs")
      return reply(
        first.result?.designs
          ?.map((r) => r.design + " · ₹" + r.price + " · " + r.parts + " parts")
          .join("\n") || "No project fits the current studio settings.",
      );
    if (results[0].name === "website_inventory") {
      const { shop, rows } = first.result || {};
      if (
        first.status !== "succeeded" ||
        network !== shop + "_stock" ||
        !validInventory(rows, shop)
      )
        throw Error("Invalid inventory from " + network);
      receive(shop, rows);
      return reply(
        rows.length +
          " available offcuts at " +
          shop +
          ". " +
          rows
            .map(
              (r) =>
                r.id +
                " · " +
                r.material +
                " " +
                r.thickness +
                " mm · " +
                r.w +
                " × " +
                r.h +
                " · ₹" +
                r.price,
            )
            .join("\n"),
      );
    }
    if (results[0].name === "website_plan_state") {
      const a = first.result;
      return reply(a?.summary || first.error || "No plan available.");
    }
    if (results[0].name === "website_draft_parts")
      return reply(
        first.result?.message || first.error || "Could not stage the parts.",
      );
    return reply(
      results.map((r) => read(r).text || read(r).error || r.content).join("\n"),
    );
  }
  if (names.includes("stock_reader")) return reply("", [call("stock_reader")]);
  if (bidding && names.includes("website_quote"))
    return reply("", [
      call("website_inventory", {}),
      call("website_quote", { brief: JSON.stringify(bidding.plans) }),
    ]);
  if (names.includes("website_inventory"))
    return reply("", [call("website_inventory", {})]);
  if (names.includes("website_plan_state"))
    return reply("", [call("website_plan_state", {})]);
  if (names.includes("layout_analyst")) {
    if (bidding)
      return reply(
        "",
        bidding.ids.map((id) => {
          const peer = names.find((n) => n.endsWith(id + "_stock"));
          if (!peer) throw Error("Missing peer " + id);
          return call(peer, {
            request: "Check inventory and quote the approved panel dimensions.",
          });
        }),
      );
    if (/what can i (make|build)|find designs|project ideas/i.test(ask))
      return reply("", [call("website_find_designs", {})]);
    const wanted = shops.filter(
      (s) =>
        ask.toLowerCase().includes(s.id) ||
        /all workshops|sync stock/i.test(ask),
    );
    if (wanted.length) {
      const peers = wanted
        .map((s) => names.find((n) => n.endsWith(s.id + "_stock")))
        .filter(Boolean);
      if (!peers.length) throw Error("Workshop tools unavailable.");
      return reply("", [
        call("layout_analyst", { request: "Check the current layout" }),
        ...peers.map((n) =>
          call(n, {
            request: "Read public sheet availability, sizes and prices.",
          }),
        ),
      ]);
    }
    const draft = parseBrief(ask);
    if (draft.parts.length)
      return reply("", [call("website_draft_parts", draft)]);
    if (
      !/cost|plan|price|waste|utili|fit|layout|sheet|summary|how much/i.test(
        ask,
      )
    )
      return reply(
        "Try “12 signs 100 × 150 mm, 6 mm birch, under ₹500” or “Check all workshops”. For general questions, connect a model in settings.",
      );
    return reply("", [call("layout_analyst")]);
  }
  throw Error("No compatible tool in " + network);
}
export async function runNetwork({
  request,
  site,
  settings,
  confirm,
  summary,
  designs,
  draft,
  event,
  receive,
  bidding,
}) {
  const { Engine } = await import(
    /* @vite-ignore */ new URL("runtime/engine.js", location.href).href
  );
  class KerfPactEngine extends Engine {
    async _compile(...args) {
      const out = await super._compile(...args);
      if (out.llm.baseUrl === "browser://kerfpact") {
        out.llm.chat = async (params) =>
          localModel(params, out.network.name, receive, bidding);
      }
      return out;
    }
  }
  if (!bidding) {
    window.kerfpactSummary = summary;
    window.kerfpactIdeas = designs;
    window.kerfpactDraft = (args) => {
      const bad = problem({ ...summary().inputs, ...args });
      if (bad) return { message: bad };
      draft(args);
      return { message: "Review the proposed cut list before applying it." };
    };
  }
  const engine = new KerfPactEngine({
    originUrl: new URL("./", location.href).href.replace(/\/$/, ""),
    ...settings,
  });
  engine.onConsent = async (info) => {
    const allowed = await confirm(info);
    event(
      (allowed ? "Allowed " : "Declined ") +
        info.peerLabel +
        " · " +
        info.peerOrigin,
    );
    return allowed ? "allow" : "decline";
  };
  engine.trace.addEventListener("event", ({ detail: d }) => {
    if (d.phase === "end" && d.status === "error") event(d.error);
    else if (d.phase === "end" && d.kind === "tool")
      event(
        d.tool +
          " · " +
          (d.resultPreview?.match(/^(?:Skipped|Error|The user declined)/)
            ? d.resultPreview
            : "returned"),
      );
    else if (d.kind === "composition_limit") event(d.reason);
  });
  await engine.loadTop();
  return await engine.run(request);
}
