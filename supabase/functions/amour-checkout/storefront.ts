import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { checkout } from "./checkout.js";
import { validate } from "./validate.js";

// Entry point deployed separately as amour-storefront. The public key
// identifies the project, never an admin. Only guest operations exist here.
const reply = (status: number, value: unknown = {}) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
Deno.serve(async (req: Request) => {
  const key = JSON.parse(
    Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}",
  ).default;
  if (!key?.startsWith("sb_publishable_") || req.headers.get("apikey") !== key)
    return reply(401);
  if (req.method !== "GET" && req.method !== "POST") return reply(405);
  let payload = null;
  if (req.method === "POST") {
    if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
      return reply(415);
    if (Number(req.headers.get("content-length")) > 8192) return reply(413);
    try {
      const reader = req.body!.getReader();
      const input = new Uint8Array(8192);
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (size + value.byteLength > input.length) {
          await reader.cancel();
          return reply(413);
        }
        input.set(value, size);
        size += value.byteLength;
      }
      payload = validate(
        JSON.parse(new TextDecoder().decode(input.subarray(0, size))),
      );
    } catch {
      return reply(400);
    }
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
