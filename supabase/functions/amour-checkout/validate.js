import { communes } from "./communes.js";
function attribution(meta) {
  if (
    meta?.consent !== true ||
    typeof meta.path !== "string" ||
    !/^\/(checkout|toy\/[a-z0-9-]{1,64})$/.test(meta.path) ||
    typeof meta.ua !== "string" ||
    !meta.ua.trim()
  )
    return;
  const clean = (s, pattern) =>
    typeof s === "string" && pattern.test(s) ? s : undefined;
  return {
    consent: true,
    ...(meta.site === "amourkids.vercel.app" ? { site: meta.site } : {}),
    path: meta.path,
    ua: meta.ua.slice(0, 512),
    fbp: clean(meta.fbp, /^fb\.\d\.\d{13}\.\d{1,24}$/),
    fbc: clean(meta.fbc, /^fb\.\d\.\d{13}\.[a-zA-Z0-9_-]{5,500}$/),
  };
}
export function phoneNumber(s) {
  return s
    .replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 1632)
    .replace(/[\s().-]/g, "")
    .replace(/^(?:\+213|00213)0?/, "0");
}
export function validate(input) {
  if (!input || typeof input !== "object") throw Error();
  const str = (s, n) => {
    if (
      typeof s !== "string" ||
      s.trim().length < 2 ||
      s.length > n ||
      /[\u0000-\u001f]/.test(s)
    )
      throw Error();
    return s.trim();
  };
  const { zone, method, request_id, fee, total, items } = input;
  const phone = phoneNumber(str(input.phone, 23));
  if (
    !/^0[567]\d{8}$/.test(phone) ||
    !["home", "desk"].includes(method) ||
    !/^\d{2,3}$/.test(str(zone, 3)) ||
    !/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(
      str(request_id, 36),
    )
  )
    throw Error();
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length > 20 ||
    (fee !== null && !Number.isSafeInteger(fee)) ||
    !Number.isSafeInteger(total)
  )
    throw Error();
  const lines = items.map(({ id, qty, price }) => {
    if (
      typeof id !== "string" ||
      !/^[a-z0-9-]{1,64}$/.test(id) ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 9 ||
      !Number.isSafeInteger(price)
    )
      throw Error();
    return { id, qty, price };
  });
  if (new Set(lines.map((x) => x.id)).size !== lines.length) throw Error();
  const name = str(input.commune, 90);
  const match = communes[zone]?.find((pair) => pair.includes(name));
  if (!match) throw Error("Invalid commune for delivery zone");
  return {
    request_id,
    phone,
    zone,
    method,
    name: str(input.name, 90),
    commune: match[1],
    address: "",
    meta: attribution(input.meta),
    fee,
    total,
    items: lines,
  };
}
