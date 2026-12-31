import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { checkout } from "./checkout.js";
import { validate } from "./validate.js";
import { fingerprint } from "./fingerprint.js";

const reply = (status: number, value: unknown = {}) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return reply(405);
  const token = req.headers
    .get("authorization")
    ?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!token) return reply(401);
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
  );
  const actual = Array.from(digest, (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
  if (actual !== fingerprint) return reply(401);
  let payload;
  try {
    const data = await req.json();
    payload = data.payload === null ? null : validate(data.payload);
  } catch {
    return reply(400);
  }
  try {
    const key =
      JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!key) return reply(503);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const [status, data] = await checkout(db, payload);
    return reply(Number(status), data);
  } catch {
    return reply(503);
  }
});
