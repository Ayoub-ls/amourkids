import { live, runCheckout, send } from "../server/store.js";
export default async function catalog(req, res) {
  if (req.method !== "GET") return send(res, 405, {});
  if (!live()) return send(res, 200, { demo: true });
  return runCheckout(res);
}
