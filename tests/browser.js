import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const p = await b.newPage();
p.setDefaultTimeout(3500);
p.on("pageerror", (e) => console.error(e));
p.on(
  "console",
  (m) => m.type() === "error" && console.error(m.text().slice(0, 200)),
);
try {
  if (process.argv[2] && /^https?:/.test(process.argv[2])) {
    const catalog = await (
      await p.request.get(new URL("/api/catalog", process.argv[2]).href)
    ).json();
    assert.equal(
      catalog.demo,
      true,
      "Only run this test against the demo store",
    );
  }
  await p.goto(
    process.argv[2] || "file://" + process.cwd() + "/preview/index.html",
  );
  const click = (s) => p.locator(s).first().click();
  const snap = async (name) => {
    await p.waitForTimeout(250);
    if (process.env.SCREENSHOTS)
      await p.screenshot({
        path: process.env.SCREENSHOTS + "/" + name + ".png",
      });
  };
  async function check() {
    for (const width of [320, 360, 390, 430, 760, 768, 980, 1220, 1440]) {
      await p.setViewportSize({ width, height: 844 });
      let problem = await p.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      );
      if (problem) console.log("overflow", p.url(), width);
    }
    await p.setViewportSize({ width: 390, height: 844 });
  }
  await p.waitForSelector(".card");
  assert.equal(await p.locator(".vsl video").count(), 0);
  await check();
  await snap("phone2");
  await click(".heroBtns .secondary");
  await click(".ages button:nth-child(5)");
  await click(".quiz .secondary");
  await click("dialog .icon");
  await click(".card .fav");
  await click(".card a");
  await click(".thumbs button:nth-child(2)");
  await check();
  await snap("item");
  await click(".lang");
  await check();
  await click(".buy .secondary");
  await click("dialog .qty button:last-child");
  await click("dialog a.primary");
  await check();
  await snap("shopping");
  await p.fill("input[name=name]", "Test Shop");
  await p.fill("input[name=phone]", "1234");
  assert.ok(await p.isDisabled("select[name=commune]"));
  await p.selectOption("select[name=zone]", "16");
  await p.selectOption("select[name=commune]", "Alger Centre");
  await click(".methods button:nth-child(2)");
  assert.equal(await p.locator("input[name=address]").count(), 0);
  await click("button[type=submit]");
  await p.waitForSelector("[role=alert]");
  await p.fill("input[name=phone]", "+213 555 44 33 22");
  await snap("checkout");
  await click("button[type=submit]");
  await p.waitForSelector(".receipt");
  assert.match(await p.innerText(".receipt"), /6.050/);
  await click(".receipt .primary");
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await p.setViewportSize({ width: 1280, height: 880 });
  await snap("french");
  await click(".actions .search");
  await p.fill("input[type=search]", "Livre");
  await click(".result");
  const player = p.locator("#product-video");
  await player.waitFor();
  assert.equal(
    await player.evaluate((v) => v.paused && v.playsInline && v.controls),
    true,
  );
  const poster = await player.getAttribute("poster");
  await click(".thumbs button:nth-child(2)");
  assert.equal(await player.getAttribute("poster"), poster);
  for (const width of [1280, 390]) {
    await p.setViewportSize({ width, height: 844 });
    if (width === 390) await click(".lang");
    await click(".videoThumb");
    await p.waitForFunction(() => {
      const v = document.querySelector("#product-video");
      return v.currentTime > 0 && !v.paused && v.readyState >= 2;
    });
    const box = await player.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width);
    assert.ok(Math.abs(box.width / box.height - 9 / 16) < 0.01);
    await snap("video-" + width);
    await player.evaluate((v) => {
      v.pause();
      v.currentTime = v.duration / 2;
    });
    await p.waitForFunction(() => {
      const v = document.querySelector("#product-video");
      return !v.seeking && v.currentTime > 50 && v.readyState >= 2;
    });
  }
  await click(".buy .primary");
  await p.waitForTimeout(600);
  await snap("form");
  console.log("passed", p.url());
} finally {
  await b.close();
}
