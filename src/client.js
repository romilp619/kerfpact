// Session-only credentials for optional tools on publicly hosted demos.
export const toolKeys = { Mistral: "", Tavily: "", Firecrawl: "" };
let hosted = false;
export function setHosted(value) {
  hosted = !!value;
}
export function toolHeaders(action, body, keys) {
  const vendors = ["search", "product-search"].includes(action)
    ? ["Tavily"]
    : action === "import" || (action === "belongings" && body.url)
      ? ["Firecrawl", "Mistral"]
      : ["edit", "photo", "design", "belongings"].includes(action)
        ? ["Mistral"]
        : [];
  const headers = {};
  for (const name of vendors) {
    if (!keys[name])
      throw Error(
        "Open Model settings and add your " +
          name +
          " key under Optional tools, or use manual entry.",
      );
    headers["X-KerfPact-" + name] = keys[name];
  }
  return headers;
}
export async function api(action, body = {}) {
  const r = await fetch("/api/" + action, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(hosted ? toolHeaders(action, body, toolKeys) : {}),
    },
    redirect: "error",
    body: JSON.stringify(body),
  });
  const data = await r
    .json()
    .catch(() => ({ error: "Service unavailable. Please try again." }));
  if (!r.ok || data.error)
    throw Error(data.error || "Could not process request.");
  return data;
}
export function publicRows(rows) {
  return rows
    .filter((r) => !r.collected && (!r.untilTime || r.reservedByMe))
    .map(({ id, name, material, w, h, thickness, price }) => ({
      id,
      name,
      material,
      w,
      h,
      thickness,
      price,
      shop: "exchange",
      available: true,
    }));
}
