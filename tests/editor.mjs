import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1460, height: 1000 } });
  p.setDefaultTimeout(6500);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 200));
  });
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 200));
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).last().click();
  const wait = (ms) => p.waitForTimeout(ms);
  const shot = async (name) => {
    await wait(600);
    await p.screenshot({ path: name + ".png", fullPage: true });
  };
  await p.goto(process.env.APP_URL || "http://127.0.0.1:5180/");
  await click("3D Editor");
  await click("Design studio");
  await click("Customize in 3D");
  await wait(1100);
  const canvas = p.locator(".workview canvas");
  await canvas.waitFor();
  const b = await canvas.boundingBox();
  console.log(b);
  await shot("submission/editor");
  await click("Front");
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 30, { steps: 6 });
  await p.mouse.up();
  const below = await p
    .getByLabel("Clear below (mm)", { exact: true })
    .inputValue();
  console.log("Dragged shelf", below);
  assert.ok(+below > 180);
  await p.getByTitle("Undo", { exact: true }).click();
  await p.getByTitle("Redo", { exact: true }).click();
  await p
    .getByRole("button", { name: "Add Drawer", exact: true })
    .dragTo(canvas, {
      targetPosition: { x: b.width * 0.36, y: b.height * 0.38 },
    });
  const summary = () => p.locator(".edmetrics").innerText();
  console.log(await summary());
  assert.match(await summary(), /\/12\b/);
  await click("3D");
  await click("Panel");
  await click("Sage finish");
  await click("Open drawer");
  await shot("submission/custom");
  await click("Close drawer");
  await click("Remove component");
  await click("Add Legs");
  await click("Add Back panel");
  await click("Add Door");
  await click("Open door");
  await click("Close door");
  await click("Add Divider");
  await click("Add Shelf");
  await click("Explode");
  await click("Assemble");
  console.log("Components", await summary());
  const val = async (k, n) => {
    const x = p.getByLabel(k, { exact: true });
    await x.fill(n);
    await x.press("Enter");
  };
  await val("Width", "620");
  await val("Height", "480");
  await val("Depth", "210");
  await val("Budget (₹)", "1");
  await click("Optimize");
  await p.locator(".edoption").first().click();
  await click("Apply changes");
  await val("Budget (₹)", "1500");
  await p
    .getByLabel("Design request")
    .fill("Make it 500 mm wide with a walnut finish");
  await click("Preview edits");
  await click("Apply changes");
  assert.equal(
    await p.getByLabel("Width", { exact: true }).inputValue(),
    "500",
  );
  await click("Compare");
  await click("Keep current");
  await click("Save");
  await click("Save design");
  await click("Saved plans");
  await click("Edit design");
  assert.equal(
    await p.getByLabel("Width", { exact: true }).inputValue(),
    "500",
  );
  console.log("Optimization, edits and save OK");
  await click("View in AR");
  for (const ext of ["GLB", "USDZ"]) {
    const event = p.waitForEvent("download", { timeout: 12000 });
    await click("Download " + ext);
    const file = await event;
    const bytes = await (
      await import("node:fs/promises")
    ).readFile(await file.path());
    console.log(ext, bytes.length);
    assert.equal(
      bytes.subarray(0, ext === "GLB" ? 4 : 2).toString(),
      ext === "GLB" ? "glTF" : "PK",
    );
  }
  await click("Close");
  await click("View cut plan");
  await click("3D Editor");
  assert.equal(
    await p.getByLabel("Width", { exact: true }).inputValue(),
    "500",
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("submission/editor-mobile");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
