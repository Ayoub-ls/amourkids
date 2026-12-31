import { live, runCheckout, send, body } from "../server/store.js";
export default async function orders(req, res) {
  if (req.method !== "POST") return send(res, 405, {});
  if (!live()) return send(res, 403, {});
  let payload;
  try {
    payload = await body(req);
  } catch {
    return send(res, 400, {});
  }
  return runCheckout(res, payload);
}
