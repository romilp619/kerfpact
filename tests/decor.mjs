import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1450, height: 980 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 200));
  });
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      console.log(m.text().slice(0, 140));
  });
  page.setDefaultTimeout(7000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).last().click();
  await page.goto(process.env.APP_URL || "http://127.0.0.1:5180/");
  for (const title of [
    "Laptop stand",
    "Bookshelf",
    "Wall organizer",
    "Storage box",
    "Desk organizer",
  ]) {
    await page.locator(".designrow").filter({ hasText: title }).click();
    await click("Customize in 3D");
    await click("Decor");
    const metrics = () => page.locator(".edmetrics").innerText();
    const original = await metrics();
    await click(title === "Laptop stand" ? "Laptop" : "Style for me");
    await page.getByLabel("Scene objects").waitFor();
    await page.locator(".workview canvas").waitFor();
    await page.waitForTimeout(600);
    assert.equal(original, await metrics());
    console.log(
      title,
      await page.getByLabel("Scene objects").locator("option").count(),
    );
    await page.screenshot({
      path: "submission/decor-" + title.split(" ")[0] + ".png",
    });
    if (title === "Laptop stand") {
      await click("Rotate");
      await click("Rotate");
      await page.getByLabel("Object horizontal position").press("ArrowRight");
      await click("Save");
      await click("Save design");
      await click("Saved plans");
      await click("Edit design");
      await click("Decor");
      assert.equal(
        await page.getByLabel("Object horizontal position").inputValue(),
        "5",
      );
      await click("View in AR");
      const event = page.waitForEvent("download");
      await click("Download GLB");
      console.log((await event).suggestedFilename());
      await click("Close");
    }
    await click("Clear decor");
    await click("Studio");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
