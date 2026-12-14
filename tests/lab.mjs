import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 950 },
  });
  const p = await ctx.newPage();
  const errors = [];
  ctx.on("page", (page) => page.on("pageerror", (e) => errors.push(e.message)));
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  const btn = (name, page = p) =>
    page.getByRole("button", { name, exact: true }).last();
  const click = (name, page = p) => btn(name, page).click();
  await p.goto(process.env.APP_URL || "http://127.0.0.1:5180/");
  await p.locator(".labLaunch").click();
  await p.locator(".labModel canvas").waitFor();
  await p.waitForTimeout(550);
  await p.screenshot({ path: "submission/lab.png" });
  await click("Open drawer");
  await p.waitForTimeout(600);
  await click("Close drawer");
  await click("Request offers");
  await p.getByText(/3 of 3 replied/).waitFor();
  const current = p.locator(".offerRow[aria-pressed=true]");
  assert.match(await current.innerText(), /Grainworks/);
  await click("Recheck & approve");
  await btn("Open in 3D Editor").waitFor();
  const verify = p.waitForEvent("download");
  await click("Export checks");
  const proof = JSON.parse(await readFile(await (await verify).path(), "utf8"));
  assert.equal(proof.receipt.ok, true);
  assert.equal(proof.approved, true);
  assert.equal(proof.plan.pages[0].sheet.id, "G02");
  const watch = p.getByLabel("Watch stock every 20s");
  await watch.check();
  const peer = await ctx.newPage();
  await peer.goto(await p.locator(".labPeers a").first().getAttribute("href"));
  const stock = peer.locator(".stockrow").filter({ hasText: "G02" });
  await stock.getByText("Mark unavailable").click();
  await p.bringToFront();
  await p.getByText(/Stock or price changed/).waitFor({ timeout: 32000 });
  await watch.uncheck();
  assert.match(await current.innerText(), /FormLab \+ ReMake/);
  assert.equal(await btn("Open in 3D Editor").count(), 0);
  await p.locator("#offers").scrollIntoViewIfNeeded();
  await p.screenshot({ path: "submission/adaptive.png" });
  console.log("Approval withdrawn, replaced by", await current.innerText());
  await stock.getByText("Restore sheet").click();
  await p.bringToFront();
  await click("Refresh offers");
  await p.getByText("Grainworks", { exact: true }).last().waitFor();
  await p
    .locator(".offerRow")
    .filter({ hasText: "Grainworks" })
    .first()
    .click();
  await click("Recheck & approve");
  await btn("Open in 3D Editor").waitFor();
  const returned = ctx.waitForEvent("page");
  await p.getByText("Return pieces to workshop").first().click();
  const workshop = await returned;
  workshop.setDefaultTimeout(8500);
  await workshop.getByText(/I confirm the cut/).click();
  await workshop.screenshot({ path: "submission/return.png" });
  await workshop
    .getByRole("button", { name: /Return [0-9]+ to stock/ })
    .click();
  await workshop.getByText("Cut complete").waitFor();
  assert.ok((await workshop.locator(".pactHistory").count()) >= 1);
  await p.bringToFront();
  await click("Open in 3D Editor");
  await p.locator(".workview canvas").waitFor();
  await click("Decor");
  assert.equal(
    await p.getByLabel("Scene objects").locator("option").count(),
    3,
  );
  await click("Design lab");
  await click("Refresh offers");
  await p.getByText(/Stock or price changed/).waitFor();
  assert.doesNotMatch(await current.innerText(), /Grainworks/);
  await click("Recheck & approve");
  await btn("Open in 3D Editor").waitFor();
  const second = p.waitForEvent("download");
  await click("Export checks");
  const next = JSON.parse(await readFile(await (await second).path(), "utf8"));
  assert.ok(!next.stock.some((s) => s.id === "G02"));
  assert.ok(next.stock.some((s) => s.lineage?.[0]?.id === "G02"));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => scrollTo(0, 0));
  await p.screenshot({ path: "submission/lab-mobile.png" });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "3 workshop agents, rejection on withdrawal, reapproval, live 3D handoff, reuse lineage and mobile passed",
  );
} finally {
  await browser.close();
}
