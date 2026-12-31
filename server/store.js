import { createClient } from "@supabase/supabase-js";
import { validate } from "../supabase/functions/amour-checkout/validate.js";
import { checkout } from "../supabase/functions/amour-checkout/checkout.js";
export async function runCheckout(res, payload = null) {
  try {
    const {
      SUPABASE_URL: url,
      CHECKOUT_SERVER_TOKEN: token,
      SUPABASE_PUBLISHABLE_KEY: publishable,
      SUPABASE_SECRET_KEY: direct,
    } = process.env;
    if (!token && direct) return send(res, ...(await checkout(db(), payload)));
    if (!token && !publishable?.startsWith("sb_publishable_")) throw Error();
    const endpoint = new URL(
      token ? "/functions/v1/amour-checkout" : "/functions/v1/amour-storefront",
      url,
    );
    if (
      endpoint.protocol !== "https:" ||
      !endpoint.hostname.endsWith(".supabase.co")
    )
      throw Error();
    const response = await fetch(endpoint, {
      method: token || payload ? "POST" : "GET",
      redirect: "error",
      signal: AbortSignal.timeout(16000),
      headers: {
        ...(token
          ? { Authorization: "Bearer " + token }
          : { apikey: publishable }),
        "Content-Type": "application/json",
      },
      body: token
        ? JSON.stringify({ payload })
        : payload
          ? JSON.stringify(payload)
          : undefined,
    });
    if (!response.ok)
      return send(
        res,
        [409, 429].includes(response.status) ? response.status : 503,
        {},
      );
    const data = await response.json();
    if (payload) {
      if (response.status !== 201 || !/^AK-[A-F0-9]{12}$/.test(data.reference))
        throw Error();
      return send(res, 201, { reference: data.reference });
    }
    if (data.demo !== false || !data.products?.length || !data.zones?.length)
      throw Error();
    return send(res, 200, data);
  } catch {
    return send(res, 503, {});
  }
}
export function live() {
  return process.env.STORE_MODE === "live";
}
export function db() {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  if (!url || !key) throw Error("Missing server configuration");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export function send(res, status, json) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(json));
}
export async function body(req) {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    throw Error();
  let input = req.body;
  if (!input) {
    const parts = [];
    let size = 0;
    for await (let b of req) {
      size += b.length;
      if (size > 8192) throw Error();
      parts.push(b);
    }
    input = Buffer.concat(parts).toString();
  }
  const data = typeof input === "string" ? JSON.parse(input) : input;
  if (data?.meta?.consent === true) {
    const host = req.headers.host?.toLowerCase();
    const vercel = host === "amourkids.vercel.app";
    if (host === "amourkids.netlify.app" || vercel) {
      // Ignore any site supplied in the checkout form or forwarded headers.
      delete data.meta.site;
      if (vercel) data.meta.site = host;
      data.meta.ua = req.headers["user-agent"];
    } else delete data.meta;
  }
  return validate(data);
}
export { validate };
