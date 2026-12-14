import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 970 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(5500);
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).last();
  const click = (name) => button(name).click();
  const canvas = page.locator(".workview canvas");
  const metrics = () => page.locator(".edmetrics").innerText();
  const tap = async (x, y) => {
    const b = await canvas.boundingBox();
    await canvas.click({ position: { x: b.width * x, y: b.height * y } });
  };
  await page.goto(process.env.APP_URL || "http://127.0.0.1:5180/");
  await click("3D Editor");
  await canvas.waitFor();
  const initial = await metrics();
  await click("Add Door");
  const door = await metrics();
  assert.notEqual(initial, door);
  await click("Front");
  await page.waitForTimeout(500);
  await tap(0.1, 0.2);
  assert.equal(await page.locator(".deleteSelection").count(), 0);
  await tap(0.56, 0.625);
  await button("Delete door").waitFor();
  await page.screenshot({ path: "submission/delete-door.png" });
  await click("Delete door");
  assert.equal(await metrics(), initial);
  await click("Undo");
  assert.equal(await metrics(), door);
  await tap(0.56, 0.625);
  await click("Delete door");
  await click("Add Drawer");
  await click("Open drawer");
  await click("Phone");
  await page.waitForTimeout(650);
  await tap(0.55, 0.665);
  await click("Delete phone");
  assert.equal(await page.getByLabel("Scene objects").count(), 0);
  await click("Close drawer");
  await click("Delete drawer");
  assert.equal(await metrics(), initial);
  await click("Add Legs");
  await click("Explode");
  await click("Delete legs");
  await click("Assemble");
  await click("Add Back panel");
  await click("Delete back panel");
  assert.equal(await metrics(), initial);
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Add Door");
  await button("Delete door").scrollIntoViewIfNeeded();
  const remove = await button("Delete door").boundingBox();
  const zoom = await page.getByLabel("Zoom out").boundingBox();
  assert.ok(remove.x + remove.width < zoom.x);
  await click("Delete door");
  assert.equal(await metrics(), initial);
  assert.deepEqual(errors, []);
  console.log(
    "3D selection, deletion, undo, phone, drawer, legs, back panel and mobile controls passed.",
  );
} finally {
  await browser.close();
}
