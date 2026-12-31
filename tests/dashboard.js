import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { products, zones } from "../src/data.js";
const origin = new URL(process.argv[2] || "http://localhost:3000").origin;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const p = await browser.newPage({ viewport: { width: 1440, height: 990 } });
p.setDefaultTimeout(7000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 100));
});
async function screenshot(name) {
  await p.evaluate(() => document.fonts.ready);
  if (process.env.SCREENSHOTS)
    await p.screenshot({ path: process.env.SCREENSHOTS + "/" + name + ".png" });
}
async function resize(width) {
  await p.setViewportSize({ width, height: width > 1200 ? 990 : 844 });
  assert.ok(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "Overflow at " + width,
  );
}
async function tab(label) {
  await p.waitForSelector(".adBar");
  if (await p.locator('[aria-label="Open menu"]').isVisible())
    await p.click('[aria-label="Open menu"]');
  await p.locator(".railItem").filter({ hasText: label }).first().click();
}
async function save() {
  await p.click(".adminDrawer [type=submit]");
  await p.waitForSelector("dialog", { state: "detached" });
}
const record = (name) =>
  p.locator(".rowName").filter({ hasText: name }).first().click();
try {
  const config = await (
    await p.request.get(origin + "/api/admin-config")
  ).json();
  assert.ok(!config.checkoutLive);
  if (!config.demo) {
    assert.ok(config.key.startsWith("sb_publishable_"));
    await p.goto(origin + "/admin");
    await p.waitForSelector(".login [name=email]");
    await screenshot("admin-signin");
    await p.click(".login .trial");
  } else await p.goto(origin + "/admin?demo=1");
  await p.waitForSelector(".metric");
  await screenshot("admin-dashboard");
  assert.equal(await p.locator(".metric").count(), 4);
  for (const w of [320, 360, 430, 768, 820, 900, 1045, 1200, 390])
    await resize(w);
  await screenshot("admin-phone");
  await p.selectOption(".range select", "30");
  assert.equal(await p.locator(".dayPoint").count(), 30);
  await tab("Orders");
  await p.fill("input[type=search]", "DEMO-1934");
  await record("DEMO-1934");
  await p.selectOption("select[name=status]", "confirmed");
  await p.fill("input[name=tracking_number]", "Sample-123");
  await screenshot("admin-order");
  await save();
  await p.waitForSelector("td .confirmed");
  const download = p.waitForEvent("download");
  await p.click(".titleRow button");
  assert.match((await download).suggestedFilename(), /orders.*csv/);
  await p.reload();
  await tab("Orders");
  await p.fill("input[type=search]", "Sample-123");
  await record("DEMO-1934");
  assert.equal(await p.inputValue("select[name=status]"), "confirmed");
  await p.selectOption("select[name=status]", "cancelled");
  p.once("dialog", (d) => d.accept());
  await save();
  await tab("Products");
  await record("Livre");
  assert.equal(await p.inputValue("[name=stock]"), "72");
  await p.fill("[name=stock]", "65");
  await screenshot("admin-product");
  await save();
  await resize(1280);
  await p.click(".titleRow button");
  await p.fill("[name=id]", "sample-product");
  await p.fill("[name=title0]", "لعبة");
  await p.fill("[name=title1]", "Sample product");
  await p.fill("[name=price]", "2000");
  await p.fill("[name=stock]", "12");
  await p.selectOption('[aria-label="Sample photo"]', { index: 1 });
  await save();
  await p.waitForSelector("td .inactive");
  await tab("Delivery");
  await p.fill("input[type=search]", "Alger");
  await record("Alger");
  await p.fill("[name=home]", "700");
  await save();
  await p.waitForSelector('td:text("700 DA")');
  await p.goto(origin + "/toy/book");
  await p.waitForSelector(".pairOffer");
  await p.click(".lang");
  await p.click(".buy .secondary");
  await p.click("dialog .qty button:last-child");
  assert.match(await p.innerText("dialog"), /14.400/);
  await p.click("dialog .qty button:last-child");
  assert.match(await p.innerText("dialog"), /22.300/);
  // Run the connected UI with a local fixture. No messages or edits reach the project.
  await p.route("**/api/admin-config", (r) =>
    r.fulfill({
      json: {
        url: "https://test.invalid",
        key: "sb_publishable_fixture",
        checkoutLive: false,
      },
    }),
  );
  let book = {
    ...products.find((p) => p.id === "book"),
    active: false,
    stock: 70,
    revision: 1,
  };
  let canManage = true;
  let order = {
    reference: "AK-TEST",
    created_at: new Date().toISOString(),
    customer: "Test",
    zone: "16",
    method: "home",
    status: "pending",
    delivery_fee: null,
    total: null,
    subtotal: 14400,
    tracking_number: null,
    items: [{ ...book, qty: 2 }],
    revision: 0,
  };
  await p.route("https://test.invalid/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    const json = (data) => route.fulfill({ json: data });
    if (url.pathname === "/auth/v1/token")
      return json({
        access_token: "fixture",
        token_type: "bearer",
        expires_in: 3600,
        refresh_token: "fixture-refresh",
        user: { id: "fixture-user", email: "test@example.org" },
      });
    if (url.pathname === "/rest/v1/rpc/is_store_admin") return json(canManage);
    if (url.pathname === "/rest/v1/products") {
      if (req.method() === "PATCH") {
        assert.equal(url.searchParams.get("revision"), "eq.1");
        assert.deepEqual(req.postDataJSON(), { price: 8000 });
        book = { ...book, price: 8000, revision: 2 };
        return json([{ id: "book" }]);
      }
      return json([book]);
    }
    if (url.pathname === "/rest/v1/delivery_zones")
      return json([{ ...zones[15], active: true }]);
    if (url.pathname === "/rest/v1/orders") {
      if (req.method() === "PATCH") {
        const patch = req.postDataJSON();
        assert.equal(patch.delivery_fee, 600);
        assert.equal(patch.status, "confirmed");
        assert.equal("total" in patch, false);
        order = { ...order, ...patch, total: 15000, revision: 1 };
        return json([{ reference: order.reference }]);
      }
      return json([order]);
    }
    return route.abort();
  });
  await p.goto(origin + "/admin");
  await p.click(".login .aLink");
  await p.fill("[name=email]", "test@example.org");
  await p.fill("[name=password]", "fixture-only");
  await p.click(".login .mainBtn");
  await p.waitForSelector(".metric");
  await tab("Orders");
  await p.waitForSelector("td small:text('Delivery pending')");
  await record("AK-TEST");
  await p.selectOption("[name=status]", "confirmed");
  assert.equal(
    await p
      .locator("[name=delivery_fee]")
      .evaluate((e) => e.validity.valueMissing),
    true,
  );
  await p.fill("[name=delivery_fee]", "600");
  assert.match(await p.innerText(".editorLine.total"), /15,000 DA/);
  await save();
  await p.waitForSelector('td b:text("15,000 DA")');
  await tab("Products");
  await record("Livre");
  await p.fill("[name=price]", "8000");
  await save();
  await p.waitForSelector('td:text("8,000 DA")');
  await p.click('a[href="/?preview=drafts"]');
  await p.click(".card a");
  await p.waitForSelector(".pairOffer");
  assert.match(p.url(), /book\?preview=drafts/);
  assert.match(await p.innerText("main"), /8.000/);
  canManage = false;
  await p.click(".draftNotice a");
  await p.waitForSelector(".problem");
  assert.match(await p.innerText(".problem"), /does not have admin access/);
  assert.deepEqual(errors, []);
  console.log(
    "Dashboard, responsive views, order edits, export, stock, delivery and pair offer passed",
  );
} finally {
  await browser.close();
}
