import test from "node:test";
import assert from "node:assert/strict";
import catalog from "../api/catalog.js";
import order from "../api/orders.js";
import { demo } from "../src/data.js";
function response() {
  return {
    writeHead(status) {
      this.status = status;
    },
    end(value) {
      this.json = JSON.parse(value);
    },
  };
}
test("Demo is read-only. Live mode uses server REST endpoints. No real network calls.", async (t) => {
  process.env.STORE_MODE = "demo";
  let res = response();
  await order({ method: "POST" }, res);
  assert.equal(res.status, 403);
  process.env.STORE_MODE = "live";
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SECRET_KEY = "test-only";
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const path = new URL(url).pathname;
    let value;
    if (path === "/rest/v1/products") value = demo.products;
    else if (path === "/rest/v1/delivery_zones") value = demo.zones;
    else if (path === "/rest/v1/rpc/place_cod_order") {
      assert.equal(JSON.parse(options.body).payload.phone, "0555123456");
      value = "AK-TEST";
    } else throw Error(path);
    return new Response(JSON.stringify(value), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  await catalog({ method: "GET" }, res);
  assert.equal(res.status, 200);
  assert.equal(
    res.json.media,
    "https://example.supabase.co/storage/v1/object/public/amourkids/",
  );
  assert.equal(res.json.products.length, 5);
  await order(
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: {
        request_id: crypto.randomUUID(),
        phone: "+213 555 12 34 56",
        name: "Test client",
        zone: "16",
        commune: "Alger Centre",
        method: "home",
        address: "Test address",
        items: [{ id: "lamp", qty: 2, price: 2900 }],
        fee: 500,
        total: 6300,
      },
    },
    res,
  );
  assert.equal(res.status, 201);
  assert.equal(res.json.reference, "AK-TEST");
});
