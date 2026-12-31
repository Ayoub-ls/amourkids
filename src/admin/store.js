import { createClient } from "@supabase/supabase-js";
import { products, zones, lineTotal, demoKey, mediaPath } from "../data";

export const transitions = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};
export const statuses = Object.keys(transitions);
export const ids = { products: "id", orders: "reference", zones: "code" };
export function cash(n) {
  return new Intl.NumberFormat("en-US").format(n) + " DA";
}
export const day = (date) =>
  new Date(new Date(date).getTime() + 3600000).toISOString().slice(0, 10);
export const dateLabel = (date, options = { day: "numeric", month: "short" }) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Algiers",
    ...options,
  }).format(new Date(date));
export const clientFor = ({ url, key }) =>
  createClient(url, key, {
    auth: { storageKey: "amourkids-auth", storage: window.sessionStorage },
  });
export const message = (error) =>
  error?.message === "conflict"
    ? "This record changed. Refresh and open it again."
    : error?.message === "forbidden"
      ? "This account does not have admin access."
      : error?.code === "23505"
        ? "That ID already exists. Choose a different one."
        : "Could not complete the request. Check your connection and try again.";

function example() {
  const catalog = products.map((p, i) => ({
    ...p,
    active: true,
    stock: [16, 70, 8, 24, 5][i],
  }));
  const names = [
    "Yasmine B.",
    "Nadia K.",
    "Lina A.",
    "Amel M.",
    "Rania T.",
    "Sara D.",
    "Meriem H.",
    "Ines Z.",
  ];
  const areas = [15, 30, 8, 24, 18, 5, 34, 41];
  const samples = [
    "pending",
    "confirmed",
    "pending",
    "shipped",
    "delivered",
    "delivered",
    "cancelled",
    "shipped",
    "delivered",
    "returned",
    "delivered",
    "confirmed",
  ];
  const rows = Array.from({ length: 96 }, (_, i) => {
    const z = zones[areas[(i * 3 + Math.floor(i / 4)) % 8]];
    const p = catalog[[1, 0, 3, 1, 2, 4, 0, 1, 3][i % 9]],
      qty = i % 7 === 0 ? 2 : 1;
    const sku = {
      id: p.id,
      title: p.title,
      qty,
      price: p.price,
      pair_price: p.pair_price,
    };
    const method = i % 3 === 1 ? "desk" : "home";
    const status =
      i < 12
        ? samples[i]
        : i % 9 === 0
          ? "cancelled"
          : i % 13 === 0
            ? "returned"
            : i % 6 === 0
              ? "shipped"
              : "delivered";
    const created = new Date(
      Date.now() - (i * 7.5 + (i % 5) * 1.1) * 3600000,
    ).toISOString();
    return {
      reference: "DEMO-" + (1934 - i),
      customer: names[i % 8],
      phone: "05•• •• •• " + String(97 - i).padStart(2, "0"),
      address: "Sample address",
      commune: z.title[1],
      zone: z.code,
      method,
      delivery_fee: z[method],
      total: lineTotal(sku) + z[method],
      items: [sku],
      status,
      tracking_number: null,
      created_at: created,
      first_confirmed_at: ["pending", "cancelled"].includes(status)
        ? null
        : created,
    };
  });
  return {
    products: catalog,
    zones: zones.map((z) => ({ ...z, active: true })),
    orders: rows,
  };
}
export function demoStore() {
  let initial;
  try {
    initial = JSON.parse(localStorage.getItem(demoKey));
  } catch {}
  let state = initial || example();
  return {
    demo: true,
    image: (f) => "/media/" + f,
    async load() {
      return state;
    },
    async save(table, before, changes) {
      const key = ids[table];
      const rows = state[table];
      if (!before && rows.some((r) => r[key] === changes[key]))
        throw { code: "23505" };
      let products = state.products;
      if (
        table === "orders" &&
        changes.status === "cancelled" &&
        before.status !== "cancelled"
      ) {
        products = products.map((p) => ({
          ...p,
          stock: p.stock + (before.items.find((i) => i.id === p.id)?.qty || 0),
        }));
      }
      if (
        table === "orders" &&
        before?.status === "pending" &&
        changes.status === "confirmed"
      )
        changes = { ...changes, first_confirmed_at: new Date().toISOString() };
      const updates = before
        ? rows.map((r) => (r[key] === before[key] ? { ...r, ...changes } : r))
        : [...rows, changes];
      const next = { ...state, products, [table]: updates };
      localStorage.setItem(demoKey, JSON.stringify(next));
      state = next;
    },
    reset() {
      localStorage.removeItem(demoKey);
      state = example();
    },
  };
}
async function result(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}
async function readAll(db, table, field, ascending = true) {
  const rows = [];
  const size = 500;
  for (let start = 0; ; start += size) {
    let query = db.from(table).select("*").order(field, { ascending });
    if (table === "orders") query = query.order("reference");
    const chunk = await result(query.range(start, start + size - 1));
    rows.push(...chunk);
    if (chunk.length < size) return rows;
  }
}
export async function draftCatalog() {
  const res = await fetch("/api/admin-config", { cache: "no-store" });
  const config = await res.json();
  if (!res.ok || !config.key) throw Error("forbidden");
  const db = clientFor(config);
  if (!(await result(db.rpc("is_store_admin")))) throw Error("forbidden");
  const [products, zones] = await Promise.all([
    readAll(db, "products", "position"),
    readAll(db, "delivery_zones", "code"),
  ]);
  return {
    demo: true,
    products,
    zones: zones.filter((z) => z.active),
    media: mediaBase(db),
  };
}
function mediaBase(db) {
  return db.storage
    .from("amourkids")
    .getPublicUrl("")
    .data.publicUrl.replace(/\/?$/, "/");
}
export function connectedStore(db) {
  const bucket = db.storage.from("amourkids");
  return {
    demo: false,
    image: (f) => mediaPath(f, mediaBase(db)),
    async load() {
      if (!(await result(db.rpc("is_store_admin")))) throw Error("forbidden");
      const [products, zones, orders] = await Promise.all([
        readAll(db, "products", "position"),
        readAll(db, "delivery_zones", "code"),
        readAll(db, "orders", "created_at", false),
      ]);
      return { products, zones, orders };
    },
    async save(table, before, changes) {
      const key = ids[table],
        ref = db.from(table === "zones" ? "delivery_zones" : table);
      const q = before
        ? ref
            .update(changes)
            .eq(key, before[key])
            .eq("revision", before.revision)
        : ref.insert(changes);
      const saved = await result(q.select(key).maybeSingle());
      if (!saved) throw Error("conflict");
    },
    async upload(file) {
      const ext = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "video/mp4": "mp4",
      }[file.type];
      if (!ext || file.size > 50 * 1024 * 1024) throw Error("Unsupported file");
      const path = crypto.randomUUID() + "." + ext;
      await result(
        bucket.upload(path, file, { contentType: file.type, upsert: false }),
      );
      return path;
    },
  };
}
