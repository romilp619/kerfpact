import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 970 } });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).last().click();
  const shot = async (name) => {
    await p.waitForTimeout(700);
    await p.screenshot({ path: "submission/" + name + ".png" });
  };
  await p.goto(process.env.APP_URL || "http://127.0.0.1:5180/");
  await click("3D Editor");
  await p.locator(".workview canvas").waitFor();
  await click("Add Drawer");
  const metrics = () => p.locator(".edmetrics").innerText();
  const before = await metrics();
  await click("Open drawer");
  await click("Phone");
  const surface = () => p.getByLabel("Surface", { exact: true }).inputValue();
  const path = await surface();
  assert.match(path, /^drawer:/);
  assert.equal(await metrics(), before);
  await shot("drawer-phone");
  const b = await p.locator(".workview canvas").boundingBox();
  const x = b.x + b.width * 0.55,
    y = b.y + b.height * 0.665;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 38, y + 10, { steps: 5 });
  await p.mouse.up();
  const horizontal = () =>
    p.getByLabel("Object horizontal position").inputValue();
  const moved = await horizontal();
  assert.ok(+moved > 0);
  await click("Tablet");
  await p.getByText(/No space in this drawer/).waitFor();
  assert.equal(await surface(), path);
  await click("Close drawer");
  assert.equal(await surface(), path);
  await shot("drawer-closed");
  await click("Open drawer");
  assert.equal(await surface(), path);
  await click("Save");
  await click("Save design");
  await click("Saved plans");
  await click("Edit design");
  await click("Panels");
  await p
    .locator(".edlist button")
    .filter({ hasText: "Drawer" })
    .last()
    .click();
  await click("Open drawer");
  assert.equal(await surface(), path);
  assert.equal(await horizontal(), moved);
  assert.match(
    await p.getByLabel("Scene objects").locator("option:checked").innerText(),
    /Phone/,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("drawer-mobile");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Phone stored in " +
      path +
      " through close, reopen and save. Cut plan unchanged.",
  );
} finally {
  await browser.close();
}
