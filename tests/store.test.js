import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { validate } from "../server/store.js";
const sample = {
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
};
test("Normalize mobile numbers, reject invalid cart lines", () => {
  assert.equal(validate(sample).phone, "0555123456");
  for (const patch of [
    { phone: "1234" },
    { items: [] },
    { items: sample.items.concat(sample.items) },
    { items: [{ ...sample.items[0], qty: -1 }] },
    { method: "card" },
  ])
    assert.throws(() => validate({ ...sample, ...patch }));
});
test("Postgres checkout, price and stock integrity, retry, cancellation, privacy", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role service_role bypassrls;create role anon;create role authenticated;create schema storage;create table storage.buckets(id text primary key,name text,public bool,allowed_mime_types text[]);",
    );
    for (const f of ["schema", "templates"])
      await db.exec(readFileSync("supabase/" + f + ".sql", "utf8"));
    await db.exec(
      "update products set active=true, stock=3; update delivery_zones set active=true,home=500 where code='16'; set role service_role;",
    );
    const place = async (patch) =>
      (
        await db.query("select place_cod_order($1::jsonb) as ref", [
          JSON.stringify({ ...validate(sample), ...patch }),
        ])
      ).rows[0].ref;
    const stock = async () =>
      (await db.query("select stock from products where id='lamp'")).rows[0]
        .stock;
    for (const patch of [
      { total: 42 },
      { fee: 0 },
      { method: "desk" },
      { zone: "31" },
      { items: [{ id: "lamp", qty: 1, price: 1 }] },
      { items: [{ id: "lamp", qty: 4, price: 2900 }] },
    ])
      await assert.rejects(place(patch), /changed/);
    assert.equal(await stock(), 3);
    const ref = await place({});
    assert.equal(await place({}), ref);
    assert.equal(await stock(), 1);
    await assert.rejects(place({ request_id: crypto.randomUUID() }), /changed/);
    await db.exec(
      "update orders set status='cancelled';update orders set status='cancelled'",
    );
    assert.equal(await stock(), 3);
    await db.exec("reset role; set role anon");
    await assert.rejects(db.query("select * from orders"), /permission denied/);
    await assert.rejects(place({}), /permission denied/);
  } finally {
    await db.close();
  }
});
