import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { createHash } from "node:crypto";
import { communes } from "../supabase/functions/amour-checkout/communes.js";
import { body, validate } from "../server/store.js";
const base = {
  request_id: crypto.randomUUID(),
  name: "Local Test",
  phone: "0500000000",
  method: "home",
  zone: "16",
  commune: "Alger Centre",
  items: [{ id: "book", qty: 2, price: 7900 }],
  fee: null,
  total: 14400,
};
const meta = {
  consent: true,
  ua: "Test UA",
  path: "/toy/book",
  fbp: "fb.1.1700000000000.123",
  fbc: "fb.1.1700000000000.ab1234",
};
test("Commune coverage and strict server validation", () => {
  assert.equal(Object.keys(communes).length, 69);
  assert.equal(Object.values(communes).flat().length, 1541);
  assert.equal(
    validate({ ...base, zone: "59", commune: "أفلو" }).commune,
    "Aflou",
  );
  assert.throws(() => validate({ ...base, zone: "03", commune: "Aflou" }));
  for (const [zone, list] of Object.entries(communes)) {
    assert.ok(list.length);
    for (const [arabic, name] of list)
      assert.equal(validate({ ...base, zone, commune: arabic }).commune, name);
  }
  assert.throws(() => validate({ ...base, zone: "31" }));
  assert.throws(() => validate({ ...base, commune: "" }));
  assert.equal(validate(base).address, "");
  assert.equal(
    validate({ ...base, meta: { ...meta, consent: false } }).meta,
    undefined,
  );
  assert.equal(
    validate({ ...base, meta: { ...meta, path: "/admin" } }).meta,
    undefined,
  );
});
test("Checkout takes the production site from the request host only", async () => {
  const vercel = "amourkids.vercel.app";
  const parse = (host, site) =>
    body({
      headers: {
        host,
        "x-forwarded-host": vercel,
        "content-type": "application/json",
        "user-agent": "Test browser",
      },
      body: { ...base, meta: { ...meta, site } },
    });
  const order = await parse(vercel, "other.example");
  assert.equal(order.meta.site, vercel);
  assert.equal(order.meta.ua, "Test browser");
  assert.equal(validate(order).meta.site, vercel);
  assert.equal(
    (await parse("amourkids.netlify.app", vercel)).meta.site,
    undefined,
  );
  assert.equal(
    (await parse("amourkids-preview.vercel.app", vercel)).meta,
    undefined,
  );
});
test("Meta delivery is opt-in, confirmation-only, retryable, and idempotent", async () => {
  const db = new PGlite();
  const run = (sql) => db.exec(sql);
  const one = async (sql) => (await db.query(sql)).rows[0];
  const file = (name) => readFileSync("supabase/" + name + ".sql", "utf8");
  try {
    await run(`create role service_role bypassrls;create role anon;create role authenticated;
 create schema storage;create table storage.buckets(id text primary key,name text,public bool,allowed_mime_types text[]);create schema amour_private;`);
    for (const f of [
      "schema",
      "phone-shipping",
      "templates",
      "confirmed-purchases",
      "first-confirmation",
    ])
      await run(file(f));
    await run(`update products set active=true,stock=70 where id='book';update delivery_zones set active=true,quote_by_phone=true where code='16';
 create schema vault;create table vault.decrypted_secrets(name text,decrypted_secret text);
 create schema extensions; create type extensions.http_request as (verb text,url text,headers text[],mime text,body text);
 create function extensions.http_header(text,text) returns text language sql as $$select $1||$2$$;
 create table public.mock_calls(body jsonb);
 create function extensions.http(r extensions.http_request) returns table(status int,content text) language plpgsql as $$
 begin insert into public.mock_calls values (r.body::jsonb); return query select case when (select count(*) from public.mock_calls)=1 then 503 else 200 end,'{"events_received":1}'::text;end $$;`);
    const code = file("send-purchases");
    await run(
      code.slice(
        code.indexOf("create function amour_private.send_purchases"),
        code.indexOf("select cron.schedule"),
      ),
    );
    const place = async (meta) => {
      await run("set role service_role");
      const row = await db.query("select place_cod_order($1::jsonb) as ref", [
        JSON.stringify(
          validate({ ...base, meta, request_id: crypto.randomUUID() }),
        ),
      ]);
      await run("reset role");
      return row.rows[0].ref;
    };
    await place(undefined);
    await run("update orders set status='confirmed',delivery_fee=700");
    assert.equal(
      await one("select * from amour_private.meta_orders"),
      undefined,
    );
    const count = async () =>
      (await one("select count(first_confirmed_at)::int as n from orders")).n;
    assert.equal(await count(), 1);
    const stamp = () =>
      one(
        "select first_confirmed_at from orders where first_confirmed_at is not null",
      );
    const initial = await stamp();
    await run("update orders set status='shipped' where status='confirmed'");
    assert.deepEqual(await stamp(), initial);
    await place(meta);
    const source = await one(
      "select amour_private.purchase_event(o,m)->>'event_source_url' as url from public.orders o join amour_private.meta_orders m using (reference)",
    );
    assert.equal(source.url, "https://amourkids.netlify.app/toy/book");
    await run("update orders set status='cancelled' where status='pending'");
    assert.equal(await count(), 1);
    assert.equal(
      await one("select * from amour_private.meta_orders"),
      undefined,
    );
    const ref = await place({ ...meta, site: "amourkids.vercel.app" });
    const worker = "select amour_private.send_purchases()";
    await run(worker);
    assert.equal(
      (await one("select next_attempt from amour_private.meta_orders"))
        .next_attempt,
      null,
    );
    await run(
      "update orders set status='confirmed',delivery_fee=700 where status='pending';" +
        worker,
    );
    assert.equal(
      (await one("select attempts from amour_private.meta_orders")).attempts,
      0,
    );
    await run(
      "insert into vault.decrypted_secrets values('META_CAPI_ACCESS_TOKEN','https://supabase.com/dashboard/project/example/integrations/vault/secrets');" +
        worker,
    );
    assert.equal(await one("select * from mock_calls"), undefined);
    assert.equal(
      (await one("select attempts from amour_private.meta_orders")).attempts,
      0,
    );
    await run(
      "update vault.decrypted_secrets set decrypted_secret=repeat('x',24);" +
        worker,
    );
    assert.equal(
      (await one("select result from amour_private.meta_orders")).result,
      "HTTP 503",
    );
    await run(
      "update amour_private.meta_orders set next_attempt=now();" +
        worker +
        ";update orders set status=status;" +
        worker,
    );
    const calls = (await db.query("select body from mock_calls")).rows;
    assert.equal(calls.length, 2);
    assert.equal(await count(), 2);
    assert.deepEqual(calls[0], calls[1]);
    const event = calls[0].body.data[0];
    assert.equal(event.event_name, "Purchase");
    assert.equal(
      event.event_source_url,
      "https://amourkids.vercel.app/toy/book",
    );
    assert.equal(event.user_data.site, undefined);
    assert.equal(event.event_id, "confirmed-" + ref);
    assert.equal(event.custom_data.value, 14400);
    assert.equal(event.custom_data.currency, "DZD");
    assert.equal(
      event.user_data.ph[0],
      createHash("sha256").update("213500000000").digest("hex"),
    );
    assert.equal(event.user_data.fbc, meta.fbc);
    assert.equal(event.user_data.client_user_agent, meta.ua);
    assert.equal(
      (await one("select attribution from amour_private.meta_orders"))
        .attribution,
      null,
    );
    await run("set role authenticated");
    await assert.rejects(
      one("select * from amour_private.meta_orders"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
