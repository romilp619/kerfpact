import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 970 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(6500);
  const btn = (name) => p.getByRole("button", { name, exact: true }).last();
  const click = (name) => btn(name).click();
  const shot = async (name) => {
    await p.waitForTimeout(420);
    await p.screenshot({ path: "submission/" + name + ".png" });
  };
  const background = () =>
    p
      .locator(".modelview")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  const grid = p.getByRole("switch", { name: "Show grid" });
  await p.goto(process.env.APP_URL || "http://127.0.0.1:5180/");
  await p.locator(".render canvas").waitFor();
  await click("Background");
  await click("Midnight background");
  assert.equal(await background(), "rgb(30, 37, 47)");
  await grid.click();
  await click("Close background");
  await shot("studio-midnight");
  await click("3D Editor");
  assert.equal(await background(), "rgb(30, 37, 47)");
  await click("Pure White finish");
  const cost = await p.locator(".edmetrics").innerText();
  await click("Background");
  assert.equal(await grid.getAttribute("aria-checked"), "false");
  await grid.click();
  await shot("editor-background");
  await p.getByLabel("Background hex").fill("#354552");
  assert.equal(await background(), "rgb(53, 69, 82)");
  await p.keyboard.press("Escape");
  await click("Full screen editor");
  await click("Background");
  await click("Mist background");
  assert.equal(await background(), "rgb(216, 232, 245)");
  await p.keyboard.press("Escape");
  assert.ok(await p.locator(".viewportFull").count());
  await click("Full screen editor");
  assert.equal(
    await btn("Pure White finish").getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(await p.locator(".edmetrics").innerText(), cost);
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Background");
  await shot("mobile-background");
  await click("Mist background");
  assert.equal(await btn("Background").getAttribute("aria-expanded"), "false");
  await p.reload();
  await p.locator(".render canvas").waitFor();
  assert.equal(await background(), "rgb(216, 232, 245)");
  await click("Background");
  await click("Reset");
  assert.equal(await grid.getAttribute("aria-checked"), "true");
  assert.equal(
    await p.locator(".modelview").evaluate((el) => el.style.background),
    "",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Studio and editor backgrounds, grid, colour, full screen, persistence and reset passed.",
  );
} finally {
  await browser.close();
}
