import { live, send } from "../server/store.js";

export default function adminConfig(req, res) {
  if (req.method !== "GET") return send(res, 405, {});
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  if (!key && !live()) return send(res, 200, { demo: true });
  if (!url || !key?.startsWith("sb_publishable_")) return send(res, 503, {});
  return send(res, 200, { url, key, checkoutLive: live() });
}
