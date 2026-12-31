import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { products, lineTotal } from "../src/data.js";
import config from "../api/admin-config.js";

test("Admin configuration never returns the service credential", async () => {
  const res = {
    writeHead(status) {
      this.status = status;
    },
    end(data) {
      this.body = data;
    },
  };
  process.env.STORE_MODE = "live";
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SECRET_KEY = "sb_secret_example";
  process.env.SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_SECRET_KEY;
  config({ method: "GET" }, res);
  assert.equal(res.status, 503);
  process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_example";
  config({ method: "GET" }, res);
  assert.equal(res.status, 200);
  assert.ok(!res.body.includes("sb_secret"));
});

test("Verified admin, stock reservation, pair pricing and least privilege", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
 create role anon;
 create role authenticated;
 create role service_role bypassrls;
 create schema storage;
 create table storage.buckets(id text primary key,name text,public bool,allowed_mime_types text[]);
 create table storage.objects(bucket_id text);
 create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
 insert into auth.users values (auth.uid(),'owner@example.org',null);`);
    for (const f of ["schema", "admin", "phone-shipping", "templates"])
      await db.exec(readFileSync("supabase/" + f + ".sql", "utf8"));
    const one = async (sql) => (await db.query(sql)).rows[0];
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select * from public.orders"),
      /permission denied/,
    );
    await db.exec("reset role; set role authenticated");
    assert.equal((await one("select is_store_admin() ok")).ok, false);
    assert.equal(await one("select * from products"), undefined);
    await db.exec(
      "reset role; insert into amour_private.admins values ('owner@example.org'); set role authenticated",
    );
    assert.equal((await one("select is_store_admin() ok")).ok, false);
    await db.exec(
      "reset role; update auth.users set email_confirmed_at=now();set role authenticated",
    );
    assert.equal((await one("select is_store_admin() ok")).ok, true);
    await db.exec(
      "update products set active=true,stock=70 where id='book'; update delivery_zones set active=true,home=700 where code='16'; reset role;set role service_role",
    );
    const book = products.find((p) => p.id === "book");
    assert.equal(lineTotal({ ...book, qty: 2 }), 14400);
    assert.equal(lineTotal({ ...book, qty: 3 }), 22300);
    const input = {
      request_id: crypto.randomUUID(),
      phone: "0555123456",
      name: "Test order",
      zone: "16",
      method: "home",
      address: "Test address",
      commune: "Alger Centre",
      fee: 700,
      total: 15100,
      items: [{ id: "book", price: 7900, qty: 2 }],
    };
    await db.query("select place_cod_order($1::jsonb)", [
      JSON.stringify(input),
    ]);
    await db.exec("reset role;set role authenticated");
    assert.equal((await one("select total from orders")).total, 15100);
    assert.equal(
      (await one("select stock from products where id='book'")).stock,
      68,
    );
    assert.equal(
      await one(
        "update products set stock=80 where id='book' and revision=1 returning id",
      ),
      undefined,
    );
    await assert.rejects(
      db.query("update orders set total=1"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("update orders set status='delivered'"),
      /Invalid order/,
    );
    await db.exec("update orders set status='cancelled'");
    assert.equal(
      (await one("select stock from products where id='book'")).stock,
      70,
    );
    await db.exec(
      "update delivery_zones set home=null,quote_by_phone=true where code='16';reset role;set role service_role",
    );
    input.request_id = crypto.randomUUID();
    await assert.rejects(
      db.query("select place_cod_order($1::jsonb)", [JSON.stringify(input)]),
      /changed/,
    );
    input.fee = null;
    input.total = 14400;
    const ref = (
      await db.query("select place_cod_order($1::jsonb) as ref", [
        JSON.stringify(input),
      ])
    ).rows[0].ref;
    await db.exec("reset role;set role authenticated");
    assert.deepEqual(
      await one(
        "select subtotal,delivery_fee,total from orders where status='pending'",
      ),
      { subtotal: 14400, delivery_fee: null, total: null },
    );
    await assert.rejects(
      db.query("update orders set status='confirmed' where reference=$1", [
        ref,
      ]),
      /consistent_order_total/,
    );
    await db.query(
      "update orders set status='confirmed',delivery_fee=700 where reference=$1",
      [ref],
    );
    assert.equal(
      (await one("select total from orders where status='confirmed'")).total,
      15100,
    );
    await assert.rejects(
      db.query("update orders set delivery_fee=0 where reference=$1", [ref]),
      /locked/,
    );
    await db.exec(
      "reset role; delete from amour_private.admins;set role authenticated",
    );
    assert.equal(await one("select * from orders"), undefined);
  } finally {
    await db.close();
  }
});
