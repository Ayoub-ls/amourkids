import test from "node:test";
import assert from "node:assert/strict";
import orders from "../netlify/functions/orders.mjs";
import catalog from "../netlify/functions/catalog.mjs";
import config from "../netlify/functions/admin-config.mjs";

test("Hosted checkout works with only public project settings", async (t) => {
  delete process.env.CHECKOUT_SERVER_TOKEN;
  delete process.env.SUPABASE_SECRET_KEY;
  process.env.STORE_MODE = "live";
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  const get = () => new Request("https://example.netlify.app/api/catalog");
  const post = (data, headers = {}) =>
    new Request("https://example.netlify.app/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(data),
    });
  const order = {
    request_id: crypto.randomUUID(),
    name: "Test client",
    phone: "+213 555 12 34 56",
    zone: "16",
    method: "home",
    address: "Test street",
    commune: "Alger Centre",
    items: [{ id: "book", qty: 1, price: 7900 }],
    fee: null,
    total: 7900,
  };
  const mock = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(
      url.href,
      "https://example.supabase.co/functions/v1/amour-storefront",
    );
    assert.equal(init.headers.apikey, "sb_publishable_test");
    assert.equal(init.headers.Authorization, undefined);
    if (init.method === "GET")
      return Response.json({
        demo: false,
        products: [{ id: "book" }],
        zones: [{ code: "16" }],
      });
    assert.equal(init.method, "POST");
    const data = JSON.parse(init.body);
    assert.equal(data.phone, "0555123456");
    assert.equal(data.fee, null);
    assert.equal(data.status, undefined);
    if (data.total === 0) return Response.json({}, { status: 409 });
    return Response.json(
      { reference: "AK-0123456789AB", extra: "private" },
      { status: 201 },
    );
  });
  assert.equal((await config(get()).then((r) => r.json())).checkoutLive, true);
  assert.equal((await orders(get())).status, 405);
  assert.equal(
    (await orders(post(order, { "sec-fetch-site": "cross-site" }))).status,
    403,
  );
  assert.equal((await orders(post({}))).status, 400);
  assert.equal(
    (await orders(post({ ...order, name: "a".repeat(9000) }))).status,
    400,
  );
  assert.equal(mock.mock.calls.length, 0);
  const list = await catalog(get());
  assert.equal(list.status, 200);
  assert.equal(list.headers.get("Cache-Control"), "no-store");
  assert.equal((await orders(post({ ...order, total: 0 }))).status, 409);
  const result = await orders(post({ ...order, status: "delivered" }));
  assert.equal(result.status, 201);
  assert.deepEqual(await result.json(), { reference: "AK-0123456789AB" });
  const request = new Request("https://amourkids.netlify.app/api/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "user-agent": "Customer browser",
    },
    body: JSON.stringify({
      ...order,
      meta: { consent: true, ua: "Wrong user agent", path: "/toy/book" },
    }),
  });
  assert.equal((await orders(request)).status, 201);
  const sent = JSON.parse(mock.mock.calls.at(-1).arguments[1].body);
  assert.deepEqual(sent.meta, {
    consent: true,
    ua: "Customer browser",
    path: "/toy/book",
  });
  assert.equal(sent.address, "");
});
