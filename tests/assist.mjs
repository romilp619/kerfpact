// Exercise the review screens without spending vendor credits.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).last().click();
  p.setDefaultTimeout(11000);
  const calls = [];
  await p.route("**/api/**", async (route) => {
    const req = route.request();
    calls.push(req.postDataJSON());
    await route.fulfill({
      json: req.url().endsWith("product-search")
        ? {
            hits: [
              { title: "Product listing", url: "https://example.org/phone" },
            ],
          }
        : {
            items: [
              {
                name: "My device",
                kind: "phone",
                drawer: true,
                dims: [8, 150, 72],
              },
            ],
          },
    });
  });
  await p.goto("http://127.0.0.1:5180/#lab");
  await p.locator(".labModel canvas").waitFor();
  const photo = await p.locator(".labModel canvas").screenshot();
  assert.equal(calls.length, 0);
  for (const method of ["Describe", "Search", "Photo", "Link"]) {
    await click("Add with AI");
    await click(method);
    if (method === "Photo")
      await p
        .getByLabel("Belongings photo")
        .setInputFiles({
          name: "sample.png",
          mimeType: "image/png",
          buffer: photo,
        });
    else
      await p
        .getByLabel("Item description")
        .fill(method === "Link" ? "https://example.org/phone" : "A phone");
    if (method === "Search") {
      await click("Find products");
      await click("Import");
    } else await click("Identify items");
    const field = p.locator("dialog").getByLabel("My device width");
    assert.equal(await field.inputValue(), "72");
    await field.fill("75");
    await click(
      method === "Describe" ? "Replace 3 current items" : "Use reviewed items",
    );
    await p.locator("dialog").waitFor({ state: "hidden" });
  }
  assert.equal(await p.locator(".labItem").count(), 4);
  assert.deepEqual(
    calls.map((c) => Object.keys(c)[0]),
    ["brief", "location", "url", "image", "url"],
  );
  assert.ok(calls[3].image.startsWith("data:image/jpeg"));
  assert.deepEqual(errors, []);
  console.log(
    "Direct lab link, texts, photos, searches, URLs, axis correction, reviewed item replacement and append passed with fixture responses",
  );
} finally {
  await browser.close();
}
