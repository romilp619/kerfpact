import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { finishes, finishColor } from "../src/furniture.js";
import { materials } from "../src/data.js";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 970 },
  });
  page.setDefaultTimeout(8500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).last();
  const click = (name) => button(name).click();
  await page.goto(process.env.APP_URL || "http://127.0.0.1:5180/");
  await click("3D Editor");
  await click("Add Door");
  await click("Front");
  const canvas = page.locator(".workview canvas");
  const sample = () =>
    canvas.evaluate(async (el) => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const c = document.createElement("canvas");
      c.width = c.height = 20;
      const ctx = c.getContext("2d");
      ctx.drawImage(
        el,
        el.width * 0.56 - 10,
        el.height * 0.625 - 10,
        20,
        20,
        0,
        0,
        20,
        20,
      );
      const data = ctx.getImageData(0, 0, 20, 20).data;
      return [0, 1, 2, 3].map((k) =>
        Math.round(
          data.reduce((sum, v, i) => sum + (i % 4 === k ? v : 0), 0) / 400,
        ),
      );
    });
  async function check(name, material) {
    const swatch = button(name + " finish");
    const base = finishColor(name, material);
    const rgb = base
      .slice(1)
      .match(/../g)
      .map((s) => parseInt(s, 16));
    assert.equal(
      await swatch.evaluate((e) => getComputedStyle(e).backgroundColor),
      "rgb(" + rgb.join(", ") + ")",
    );
    const actual = await sample();
    console.log(material, name, base, actual);
    assert.equal(actual[3], 255);
    assert.ok(
      rgb.every(
        (v, i) => Math.abs(actual[i] - v) <= (name === "Natural" ? 8 : 1),
      ),
    );
  }
  for (const name of Object.keys(finishes)) {
    await click(name + " finish");
    await check(name, materials[0]);
  }
  for (const material of materials.slice(1)) {
    await page.getByLabel("Editor material").selectOption(material);
    await check("Pure White", material);
    await click("Natural finish");
    await check("Natural", material);
    await click("Pure White finish");
  }
  await page.getByLabel("Editor material").selectOption(materials[0]);
  await click("Panel");
  await click("Sage finish");
  await check("Sage", materials[0]);
  await click("View in AR");
  const event = page.waitForEvent("download", { timeout: 15000 });
  await click("Download GLB");
  const file = await readFile(await (await event).path());
  const gltf = JSON.parse(
    file.subarray(20, 20 + file.readUInt32LE(12)).toString(),
  );
  assert.ok(
    gltf.materials.every((m) => !m.pbrMetallicRoughness.baseColorTexture),
  );
  assert.ok(
    gltf.materials.some(
      (m) =>
        !m.pbrMetallicRoughness.baseColorFactor ||
        m.pbrMetallicRoughness.baseColorFactor.every((v) => v === 1),
    ),
  );
  assert.ok(
    gltf.materials.some(
      (m) =>
        Math.abs(m.pbrMetallicRoughness.baseColorFactor?.[0] - 0.31855) < 0.001,
    ),
  );
  await click("Close");
  await click("All");
  await click("Pure White finish");
  await click("3D");
  await click("Decor");
  await click("Style for me");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "submission/finish-white.png" });
  await click("Ivory finish");
  await page.waitForTimeout(300);
  await page.screenshot({ path: "submission/finish-ivory.png" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
