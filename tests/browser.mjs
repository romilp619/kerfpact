import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 950 },
  });
  const click = async (name) =>
    page.getByRole("button", { name, exact: true }).last().click();
  const shot = async (name) =>
    page.screenshot({
      path: "submission/" + name + ".png",
      fullPage: name !== "consent",
    });
  const see = async (text) =>
    page.getByText(text, { exact: false }).first().waitFor({ timeout: 23000 });
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => console.log("Page error", e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log("Console", m.text().slice(0, 200));
  });
  page.on("requestfailed", (r) =>
    console.log("Request failure", r.url().slice(0, 120)),
  );
  const url = process.env.APP_URL || "http://127.0.0.1:5180/";
  await page.goto(url);
  await click("Planner");
  await see("Cut planner");
  await page.evaluate(() => document.fonts.ready);
  await shot("planner");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  await page.setViewportSize({ width: 1366, height: 860 });
  await click("Ask AI");
  await page
    .locator("textarea")
    .fill("12 signs 100 × 150 mm, 6 mm birch, under ₹500");
  await click("Send request");
  await page.locator(".response").waitFor();
  console.log("Draft:", await page.locator("dialog").innerText());
  await click("Apply and optimize");
  await see("Sheet 1 of 2");
  await click("Next sheet");
  await see("Sheet 2 of 2");
  await click("Save plan");
  await page.getByLabel("Plan name").fill("Signage");
  await click("Save plan");
  await click("Saved plans");
  await see("Signage");
  await click("Open");
  await click("Export plan");
  const download = page.waitForEvent("download").catch(() => null);
  await page.getByText("Vector diagram").click();
  const file = await download;
  assert.ok(file, "SVG download");
  console.log(file.suggestedFilename());
  const svg = await (
    await import("node:fs/promises")
  ).readFile(await file.path(), "utf8");
  assert.match(svg, /<svg/);
  assert.match(svg, /A1/);
  assert.ok(svg.includes("data:image/jpeg"));
  await click("Export plan");
  const csv = page.waitForEvent("download");
  await page.getByText("All parts and positions", { exact: false }).click();
  assert.equal((await csv).suggestedFilename(), "KerfPact-cuts.csv");
  await click("Agent network");
  await click("Sync workshops");
  for (let i = 0; i < 3; i++) {
    await page.getByText("Allow once").waitFor();
    if (!i) await shot("consent");
    await click("Allow once");
  }
  await see("3 of 3 workshops synced");
  console.log(await page.locator("dialog").first().innerText());
  await click("Close");
  await click("Workshops");
  await shot("workshops");
  const partnerPage = page.waitForEvent("popup");
  await page.getByText("Workshop site").click();
  const partner = await partnerPage;
  await partner.getByText("Mark unavailable").first().click();
  await partner.getByText("Restore sheet").waitFor();
  await partner.close();
  await click("Sync workshops");
  for (let i = 0; i < 3; i++) await click(i === 1 ? "Decline" : "Allow once");
  await see("2 of 3 workshops synced");
  assert.equal(await page.getByText("G01", { exact: false }).count(), 0);
  console.log("Workshop updates and denial passed");
  await click("Planner");
  await see("Reduce A width by 1 mm");
  await page.locator(".toast").waitFor({ state: "hidden" });
  await shot("adjustment");
  await click("Apply adjustment");
  await see("12 / 12");
  await see("₹165");
  await click("Full screen");
  await click("Zoom in");
  await see("125%");
  await click("Close full screen");
  await page.getByLabel("A width").fill("0");
  await click("Optimize layout");
  await see("Enter positive whole dimensions");
  assert.ok(await page.getByText("Export plan").isDisabled());
  console.log("Alternative, zoom, validation and export lock passed");
} finally {
  await browser.close();
}
