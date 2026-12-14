import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 970 },
    hasTouch: true,
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).last();
  const click = (name) => button(name).click();
  const input = page.getByLabel("Hex colour");
  const canvas = page.locator(".workview canvas");
  const colour = () =>
    canvas.evaluate(async (el) => {
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.drawImage(el, el.width * 0.56, el.height * 0.625, 1, 1, 0, 0, 1, 1);
      return (
        "#" +
        [...ctx.getImageData(0, 0, 1, 1).data]
          .slice(0, 3)
          .map((n) => n.toString(16).padStart(2, "0"))
          .join("")
          .toUpperCase()
      );
    });
  await page.goto(process.env.APP_URL || "http://127.0.0.1:5180/");
  await click("3D Editor");
  await click("Add Door");
  await click("Front");
  const metrics = await page.locator(".edmetrics").innerText();
  await click("Custom colour");
  await input.fill("194663");
  assert.equal(await colour(), "#194663");
  const drag = async (selector) => {
    const box = await page.locator(selector).boundingBox();
    await page.mouse.move(box.x + box.width * 0.22, box.y + box.height * 0.5);
    await page.mouse.down();
    const a = await colour();
    await page.mouse.move(box.x + box.width * 0.68, box.y + box.height * 0.32, {
      steps: 5,
    });
    const b = await colour();
    assert.notEqual(a, b);
    assert.equal(b, await input.inputValue());
    await page.mouse.up();
    assert.equal(b, await colour());
  };
  await drag(".paintHue");
  await click("Undo");
  assert.equal(await colour(), "#194663");
  await canvas.click({ position: { x: 440, y: 290 } });
  await click("Panel");
  assert.equal(
    await button("Custom colour").getAttribute("aria-expanded"),
    "true",
  );
  await drag(".paintField");
  await input.fill("#2EB9AB");
  assert.equal(await colour(), "#2EB9AB");
  await input.fill("123");
  assert.equal(await colour(), "#2EB9AB");
  await input.blur();
  assert.equal(await input.inputValue(), "#2EB9AB");
  assert.equal(await page.locator(".edmetrics").innerText(), metrics);
  await click("3D");
  await page.screenshot({ path: "submission/custom-colour.png" });
  await click("Done");
  await click("Save");
  await click("Save design");
  await click("Saved plans");
  await click("Edit design");
  await click("Front");
  assert.equal(await colour(), "#2EB9AB");
  await click("View in AR");
  const event = page.waitForEvent("download", { timeout: 15000 });
  await click("Download GLB");
  const file = await readFile(await (await event).path());
  const gltf = JSON.parse(
    file.subarray(20, 20 + file.readUInt32LE(12)).toString(),
  );
  const colours = gltf.materials
    .map((m) =>
      m.pbrMetallicRoughness.baseColorFactor
        ?.slice(0, 3)
        .map((n) => Math.round((1.055 * n ** (1 / 2.4) - 0.055) * 255)),
    )
    .filter(Boolean);
  for (const rgb of [
    [25, 70, 99],
    [46, 185, 171],
  ])
    assert.ok(colours.some((c) => c.every((v, i) => v === rgb[i])));
  await click("Close");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Custom colour");
  await page.locator(".paintHue").tap();
  await page.locator(".paintField").tap();
  assert.equal(await colour(), await input.inputValue());
  await page.screenshot({ path: "submission/custom-colour-mobile.png" });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Done");
  assert.deepEqual(errors, []);
  console.log(
    "All and Panel paint, live drag, touch, undo, hex, saved design and GLB passed.",
  );
} finally {
  await browser.close();
}
