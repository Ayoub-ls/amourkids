// Intercept all network traffic. No test events reach Meta and no real order is created.
import { chromium } from "playwright-core";
const live = process.argv.includes("--live");
import { products, zones } from "../src/data.js";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const origin = "https://amourkids.netlify.app";
try {
  for (const allowed of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 375, height: 812 },
    });
    page.setDefaultTimeout(20000);
    let order,
      loaded = 0;
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "connect.facebook.net") {
        loaded++;
        return route.fulfill({
          contentType: "application/javascript",
          body: "/* simulated SDK */",
        });
      }
      if (url.origin !== origin) return route.abort();
      if (live && route.request().method() === "GET") return route.continue();
      if (url.pathname === "/api/catalog")
        return route.fulfill({
          json: {
            demo: false,
            products,
            zones: zones.map((z) => ({
              ...z,
              quote_by_phone: true,
              desk: null,
              home: null,
            })),
            media: "/media/",
          },
        });
      if (url.pathname === "/api/orders") {
        order = route.request().postDataJSON();
        return route.fulfill({
          status: 201,
          json: { reference: "AK-0123456789AB" },
        });
      }
      return route.fulfill({
        path:
          "dist" +
          (/^\/(assets|media)\//.test(url.pathname)
            ? url.pathname
            : "/index.html"),
      });
    });
    await page.goto(origin + "/toy/book?fbclid=click_12345");
    const form = page.locator("#order form");
    const on = page.locator('dialog [data-pref="on"]');
    const off = page.locator('dialog [data-pref="off"]');
    await form.waitFor();
    assert.equal(
      await page
        .locator(".adChoice,.adPreference,#order input[type=checkbox]")
        .count(),
      0,
    );
    assert.equal(loaded, 0);
    assert.ok(await page.isDisabled("[name=commune]"));
    assert.equal(await page.locator("[name=zone] option").count(), 70);
    await page.selectOption("[name=zone]", "16");
    assert.equal(await page.locator("[name=commune] option").count(), 58);
    await page.selectOption("[name=commune]", "Alger Centre");
    await page.selectOption("[name=zone]", "59");
    assert.equal(await page.inputValue("[name=commune]"), "");
    assert.equal(await page.locator("[name=commune] option").count(), 10);
    await page.selectOption("[name=commune]", "Aflou");
    assert.match(await page.innerText("[name=commune]"), /أفلو/);
    await page.click(".lang");
    assert.equal(await page.inputValue("[name=commune]"), "Aflou");
    assert.match(await page.innerText("[name=commune]"), /Aflou/);
    assert.equal(await page.locator("[name=address]").count(), 0);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await page.fill("[name=name]", "QA test");
    await page.fill("[name=phone]", "0500000000");
    if (allowed) {
      await page.click("footer button");
      assert.equal(await on.getAttribute("aria-pressed"), "false");
      assert.equal(
        await page.locator("dialog input[type=checkbox]").count(),
        0,
      );
      await on.click();
      assert.equal(await on.getAttribute("aria-pressed"), "true");
      await page.click("dialog .panelhead .icon");
      await page.waitForFunction(() =>
        window.fbq?.queue.some((a) => a[2] === "InitiateCheckout"),
      );
    }
    await page.click("button[type=submit]");
    await page.waitForSelector(".receipt");
    assert.equal(order.address, undefined);
    assert.equal(order.commune, "Aflou");
    assert.equal(order.fee, null);
    assert.equal(loaded, allowed ? 1 : 0);
    const events = await page.evaluate(
      () => window.fbq?.queue.map((a) => [...a]) || [],
    );
    if (allowed) {
      assert.equal(order.meta.consent, true);
      assert.match(order.meta.fbc, /click_12345$/);
      assert.deepEqual(
        events.filter((a) => a[0] === "trackSingle").map((a) => a[2]),
        ["PageView", "ViewContent", "InitiateCheckout"],
      );
      assert.ok(
        events.some((a) => a[0] === "init" && a[1] === "938366407778561"),
      );
    } else {
      assert.equal(order.meta, undefined);
      assert.equal(events.length, 0);
    }
    assert.ok(!JSON.stringify(events).includes("Purchase"));
    if (allowed) {
      await page.reload();
      await form.waitFor();
      await page.waitForFunction(() =>
        window.fbq?.queue.some((a) => a[2] === "ViewContent"),
      );
      assert.equal(loaded, 2);
      await page.click("footer button");
      assert.equal(await on.getAttribute("aria-pressed"), "true");
      await off.click();
      assert.equal(await on.getAttribute("aria-pressed"), "false");
      assert.ok(
        await page.evaluate(() =>
          window.fbq.queue.some((a) => a[0] === "consent" && a[1] === "revoke"),
        ),
      );
      await page.reload();
      await form.waitFor();
      await page.click("footer button");
      assert.equal(await on.getAttribute("aria-pressed"), "false");
      assert.equal(loaded, 2);
      await page.addInitScript(() => {
        localStorage.setItem("amour-meta-v1", "on");
        Object.defineProperty(navigator, "globalPrivacyControl", {
          value: true,
        });
      });
      await page.reload();
      await page.waitForSelector("#order form");
      await page.click("footer button");
      assert.equal(await on.count(), 0);
      assert.equal(loaded, 2);
    }
    assert.deepEqual(errors, []);
    console.log(
      "Pass: mobile bilingual form, consent",
      allowed,
      "no browser Purchase",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
