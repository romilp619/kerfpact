import { chromium } from "playwright";
import { unzipSync } from "fflate";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const url = process.env.APP_URL || "http://127.0.0.1:5180/";
const button = (p, n) => p.getByRole("button", { name: n, exact: true }).last();
const click = (p, n) => button(p, n).click();
const hook = (p) => {
  p.on("pageerror", (e) => console.log("error", e.message.slice(0, 180)));
  p.setDefaultTimeout(12000);
};
let server;
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  hook(page);
  await page.goto(url);
  await page.locator(".render canvas, .render .fallback").waitFor();
  await page.waitForTimeout(1500);
  const shot = async (name) =>
    page.screenshot({ path: "submission/" + name + ".png", fullPage: true });
  await shot("studio");
  await click(page, "Explode");
  await page.waitForTimeout(700);
  await shot("exploded");
  await click(page, "Assemble");
  await click(page, "Parts");
  await page.locator(".partfocus").first().click();
  await click(page, "Assembly");
  await page.getByText("Confirm joinery", { exact: false }).count();
  await click(page, "Offcuts");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(650);
  await shot("studio-mobile");
  await page.setViewportSize({ width: 1440, height: 960 });
  await click(page, "View cut plan");
  await page.getByText("7 / 7", { exact: true }).waitFor();
  await click(page, "Exchange");
  await click(page, "Impact");
  await page.getByText("From listing to cut plan").waitFor();
  await page.waitForTimeout(800);
  await shot("pilot");
  console.log("3D studio, parts, cut plan and impact passed");
  await click(page, "Add stock");
  const id = Date.now().toString().slice(-7);
  const name = "Test lab " + id;
  await page
    .getByLabel("Sheet material", { exact: true })
    .selectOption("Birch plywood");
  await page.getByLabel("Sheet thickness", { exact: true }).selectOption("12");
  for (const [key, v] of [
    ["w", "750"],
    ["h", "540"],
    ["price", "150"],
  ])
    await page.getByLabel("Sheet " + key, { exact: true }).fill(v);
  await page.getByLabel("Workshop name", { exact: true }).fill(name);
  await page
    .getByLabel("Public pickup point and hours", { exact: true })
    .fill("Demo desk");
  await page.getByText("I checked the material", { exact: false }).click();
  const getKit = page.waitForEvent("download");
  await click(page, "Add to private kit");
  await page.getByText("Download site · 1 sheet").click();
  const packed = unzipSync(await readFile(await (await getKit).path()));
  assert.ok(packed["workshop_stock.network.json"]);
  server = createServer((req, res) => {
    const path = req.url.slice(1) || "index.html";
    const data = packed[path];
    if (!data) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader(
      "Content-Type",
      path.endsWith("js")
        ? "text/javascript"
        : path.endsWith("html")
          ? "text/html"
          : "application/json",
    );
    res.end(data);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const kit = await browser.newPage();
  hook(kit);
  await kit.goto("http://127.0.0.1:" + server.address().port + "/");
  await kit.getByText(name).waitFor();
  await click(kit, "Check availability");
  await kit.waitForTimeout(700);
  console.log((await kit.locator("body").innerText()).slice(0, 500));
  await kit.getByText("750 × 540", { exact: false }).waitFor();
  console.log("Portable workshop agent passed");
  if (!process.env.APP_URL) {
    await page
      .getByLabel("Sheet material", { exact: true })
      .selectOption("Birch plywood");
    await page
      .getByLabel("Sheet thickness", { exact: true })
      .selectOption("12");
    for (const [key, v] of [
      ["w", "750"],
      ["h", "540"],
      ["price", "150"],
    ])
      await page.getByLabel("Sheet " + key, { exact: true }).fill(v);
    await page.getByText("I checked the material", { exact: false }).click();
    await click(page, "Review publication");
    await click(page, "Publish sheet");
    await page.locator(".listing").filter({ hasText: name }).waitFor();
    const buyer = await browser.newPage();
    hook(buyer);
    await buyer.goto(url);
    await click(buyer, "Exchange");
    await buyer
      .locator(".listing")
      .filter({ hasText: name })
      .getByText("Reserve", { exact: true })
      .click();
    await click(buyer, "Reserve sheet");
    const receipt = buyer
      .locator(".listing")
      .filter({ hasText: name })
      .locator(".callout b");
    await receipt.waitFor();
    const code = await receipt.innerText();
    await click(page, "Refresh");
    await page
      .locator(".listing")
      .filter({ hasText: name })
      .getByText("Enter pickup code")
      .click();
    await page.locator("dialog input").fill(code);
    await click(page, "Confirm collection");
    await page.locator("dialog").waitFor({ state: "hidden" });
    await click(buyer, "Impact");
    await click(buyer, "Refresh");
    await click(buyer, "Record build");
    await buyer
      .locator("dialog input")
      .first()
      .fill("Test shelf " + id);
    await buyer.getByLabel("Replacement quote", { exact: true }).fill("350");
    await click(buyer, "Save build");
    await buyer.getByText("Test shelf " + id, { exact: false }).waitFor();
    console.log(
      "Separate browsers confirmed handoff and actual record creation in local test DB",
    );
  }
} finally {
  await browser.close();
  server?.close();
}
