// Production storefront only. Purchase is exclusively a Supabase status event.
const pixelId = "938366407778561";
const preference = "amour-meta-v1";
const restricted = () => navigator.globalPrivacyControl === true;
export function canMeasure(path) {
  return (
    (location.origin === "https://amourkids.netlify.app" ||
      location.origin === "https://amourkids.vercel.app") &&
    /^\/(?:toy\/[a-z0-9-]+|checkout)?$/.test(path) &&
    !restricted() &&
    !/access_token|refresh_token|token_hash|[?&]code=/i.test(location.href)
  );
}
export function choice() {
  if (restricted()) return "off";
  try {
    return localStorage.getItem(preference) || "on";
  } catch {
    return "";
  }
}
let started = false;
export function saveChoice(value) {
  try {
    localStorage.setItem(preference, value);
  } catch {}
  if (value === "off") revoke();
}
export function revoke() {
  try {
    if (started) window.fbq("consent", "revoke");
  } catch {}
  try {
    for (const name of ["_fbp", "_fbc"]) {
      for (const domain of ["", "; Domain=" + location.hostname])
        document.cookie =
          name + "=; Max-Age=0; Path=/; Secure; SameSite=Lax" + domain;
    }
  } catch {}
}
function init() {
  if (started) {
    window.fbq("consent", "grant");
    return;
  }
  const q = function () {
    q.callMethod ? q.callMethod.apply(q, arguments) : q.queue.push(arguments);
  };
  q.push = q;
  q.loaded = true;
  q.version = "2.0";
  q.queue = [];
  window.fbq = window._fbq = q;
  q("set", "autoConfig", false, pixelId);
  q("init", pixelId);
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  started = true;
}
export function measure(event, lines = [], value = 0) {
  if (
    !canMeasure(location.pathname) ||
    choice() !== "on" ||
    !["PageView", "ViewContent", "AddToCart", "InitiateCheckout"].includes(
      event,
    )
  )
    return;
  try {
    if (event === "PageView") init();
    if (!started) return;
    const params = lines.length
      ? {
          content_type: "product",
          content_ids: lines.map((p) => p.id),
          contents: lines.map((p) => ({ id: p.id, quantity: p.qty || 1 })),
          num_items: lines.reduce((n, p) => n + (p.qty || 1), 0),
          currency: "DZD",
          value,
        }
      : {};
    window.fbq("trackSingle", pixelId, event, params);
  } catch {} // Blocking third-party scripts must never block an order.
}
export function attribution() {
  if (!canMeasure(location.pathname) || choice() !== "on") return;
  try {
    const read = (name) =>
      document.cookie
        .split("; ")
        .find((s) => s.startsWith(name + "="))
        ?.slice(name.length + 1);
    const click = new URLSearchParams(location.search).get("fbclid");
    const fallback =
      click && /^[\w-]{5,500}$/.test(click)
        ? "fb.1." + Date.now() + "." + click
        : undefined;
    return {
      consent: true,
      path: location.pathname,
      fbp: read("_fbp"),
      fbc: read("_fbc") || fallback,
    };
  } catch {
    return undefined;
  }
}
