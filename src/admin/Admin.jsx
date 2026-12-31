import React, { useState, useEffect, useMemo } from "react";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Truck,
  LogOut,
  Heart,
  Store,
  ArrowUpRight,
  RefreshCw,
  Search,
  ArrowRight,
  ChevronRight,
  CalendarDays,
  Wallet,
  Clock3,
  Plus,
  Menu,
  X,
  LockKeyhole,
  Undo2,
  Check,
  Mail,
  Eye,
  Database,
  TriangleAlert,
  Download,
} from "lucide-react";
import {
  clientFor,
  connectedStore,
  demoStore,
  day,
  dateLabel,
  cash,
  message,
  statuses,
  ids,
} from "./store";
import Editor from "./Editor";
import "./admin.css";
const tabs = {
  Overview: LayoutDashboard,
  Orders: ShoppingBag,
  Products: Package,
  Delivery: Truck,
};
const colors = {
  delivered: "#07887c",
  pending: "#f7ad3d",
  confirmed: "#8890dd",
  shipped: "#519ee3",
  cancelled: "#ee806e",
  returned: "#9ca7b6",
};
const capitalize = (s) => s[0].toUpperCase() + s.slice(1);
function Brand() {
  return (
    <a className="logo" href="/">
      <span>
        Amour<b>Kids</b>
        <Heart size={16} fill="currentColor" />
        <i>✦</i>
      </span>
    </a>
  );
}
function Center({ children }) {
  return (
    <div className="ak admCenter">
      <div className="admCard login">
        <Brand />
        {children}
      </div>
    </div>
  );
}
function Login({ client, preview }) {
  const [mode, choose] = useState("email"),
    [busy, wait] = useState(false),
    [notice, notify] = useState("");
  async function login(e) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const email = fields.get("email").trim();
    wait(true);
    notify("");
    try {
      const { error } =
        mode === "email"
          ? await client.auth.signInWithOtp({
              email,
              options: { emailRedirectTo: location.origin + "/admin" },
            })
          : await client.auth.signInWithPassword({
              email,
              password: fields.get("password"),
            });
      if (error) throw error;
      if (mode === "email")
        notify(
          "Check your inbox. Open the sign-in link on this device to continue.",
        );
    } catch (e) {
      notify(
        e.status === 429
          ? "Please wait before requesting another email."
          : mode === "email"
            ? "The link could not be sent. Try again in a moment."
            : "Unable to sign in. Check your details.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <Center>
      <h1>Store admin</h1>
      <p>Sign in with your approved AmourKids email.</p>
      <form onSubmit={login}>
        <label>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
          />
        </label>
        {mode === "password" && (
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
            />
          </label>
        )}
        {notice && <p role="status">{notice}</p>}
        <button className="aBtn mainBtn" disabled={busy}>
          {mode === "email" ? <Mail /> : <LockKeyhole />}
          {busy
            ? "Please wait…"
            : mode === "email"
              ? "Email me a sign-in link"
              : "Sign in"}
        </button>
      </form>
      <button
        className="aLink"
        onClick={() => {
          choose(mode === "email" ? "password" : "email");
          notify("");
        }}
      >
        {mode === "email" ? "Use a password instead" : "Use an email link"}
      </button>
      {preview && (
        <a className="aBtn trial" href="/admin?demo=1">
          Explore with sample data <ArrowRight />
        </a>
      )}
    </Center>
  );
}
export default function Admin() {
  const [config, configure] = useState(null),
    [session, sign] = useState(undefined),
    [error, fail] = useState(false);
  const demo =
    config &&
    (config.demo ||
      (!config.checkoutLive &&
        new URLSearchParams(location.search).get("demo") === "1"));
  const client = useMemo(
    () => (config?.key && !demo ? clientFor(config) : null),
    [config, demo],
  );
  const store = useMemo(
    () => (demo ? demoStore() : client ? connectedStore(client) : null),
    [demo, client],
  );
  useEffect(() => {
    fetch("/api/admin-config", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(configure)
      .catch(() => fail(true));
  }, []);
  useEffect(() => {
    if (!client || demo) return;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, s) => sign(s));
    return () => subscription.unsubscribe();
  }, [client, demo]);
  if (error)
    return (
      <Center>
        <h1>Admin unavailable</h1>
        <p>Check the connection and Supabase configuration.</p>
        <button className="aBtn" onClick={() => location.reload()}>
          Retry
        </button>
      </Center>
    );
  if (!config || (!demo && session === undefined))
    return (
      <Center>
        <p>Opening your dashboard…</p>
      </Center>
    );
  if (!demo && !session)
    return <Login client={client} preview={!config.checkoutLive} />;
  return (
    <Dashboard
      key={demo ? "demo" : session.user.id}
      store={store}
      email={demo ? "Local sample data" : session.user.email}
      configured={!!config.key}
      live={config.checkoutLive}
      logout={() => client.auth.signOut({ scope: "local" })}
    />
  );
}
function Dashboard({ store, email, configured, live, logout }) {
  const [tab, choose] = useState("Overview"),
    [data, load] = useState(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [filter, select] = useState("all"),
    [query, search] = useState(""),
    [days, range] = useState(7),
    [orderDays, setOrderDays] = useState(0),
    [edit, open] = useState(null),
    [menu, toggle] = useState(false),
    [limit, expand] = useState(20),
    [toast, say] = useState("");
  const demo = store.demo;
  async function reload() {
    wait(true);
    fail("");
    try {
      load(await store.load());
    } catch (e) {
      load(null);
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    reload();
  }, [store]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => say(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  function go(page, status = "all", period = 0) {
    setOrderDays(period);
    choose(page);
    search("");
    select(status);
    expand(20);
    toggle(false);
    window.scrollTo(0, 0);
  }
  function reset() {
    if (
      confirm(
        "Reset the sample orders, products and delivery fees on this browser?",
      )
    ) {
      store.reset();
      go("Overview");
      reload();
    }
  }
  const pending = data?.orders.filter((o) => o.status === "pending").length;
  const table =
    tab === "Products" ? "products" : tab === "Delivery" ? "zones" : "orders";
  const names = Object.fromEntries(
    (data?.zones || []).map((z) => [z.code, z.title[1]]),
  );
  const start = orderDays ? day(Date.now() - (orderDays - 1) * 86400000) : null;
  const filtered =
    data?.[table].filter((row) => {
      if (table === "orders" && start && day(row.created_at) < start)
        return false;
      const text =
        table === "orders"
          ? [
              row.customer,
              row.reference,
              row.phone,
              row.tracking_number,
              row.commune,
              names[row.zone],
              ...row.items.map((i) => i.title),
            ]
          : [row.id, row.title, row.code];
      const matches =
        filter === "all" ||
        (table === "orders"
          ? row.status === filter
          : filter === "low"
            ? row.active && row.stock < 10
            : row.active === (filter === "active"));
      return (
        matches &&
        text.flat().join(" ").toLowerCase().includes(query.trim().toLowerCase())
      );
    }) || [];
  const list = filtered.slice(0, limit);
  const filters =
    table === "orders"
      ? statuses
      : table === "products"
        ? ["active", "inactive", "low"]
        : ["active", "inactive"];
  const name = table === "zones" ? "wilayas" : table;
  return (
    <div className="ak">
      {menu && (
        <button
          aria-label="Close menu"
          className="shade"
          onClick={() => toggle(false)}
        />
      )}
      <div className={"rail " + (menu ? "isOpen" : "")}>
        <div className="brandrow">
          <Brand />
          <button
            className="mobile"
            onClick={() => toggle(false)}
            aria-label="Close"
          >
            <X />
          </button>
        </div>
        <div className="menuLabel">Workspace</div>
        {Object.entries(tabs).map(([name, Icon]) => (
          <button
            key={name}
            className={"railItem " + (name === tab ? "selected" : "")}
            onClick={() => go(name)}
          >
            <Icon />
            {name}
            {name === "Orders" && !!pending && <b>{pending}</b>}
          </button>
        ))}
        <div className="pushDown" />
        {!demo && data && (
          <a className="railItem" href="/?preview=drafts">
            <Eye />
            Preview catalogue
          </a>
        )}
        <a className="railItem" href="/" target="_blank" rel="noreferrer">
          <Store />
          View store
          <ArrowUpRight />
        </a>
        {demo && (
          <button className="railItem" onClick={reset}>
            <Undo2 />
            Reset sample data
          </button>
        )}
        <div className="account">
          <span>{demo ? "AK" : email.slice(0, 2).toUpperCase()}</span>
          <div>
            <b>{demo ? "Demo workspace" : "Administrator"}</b>
            <small title={email}>{email}</small>
          </div>
          {configured && (
            <button
              title={demo ? "Back to sign in" : "Sign out"}
              aria-label={demo ? "Back to sign in" : "Sign out"}
              onClick={() => (demo ? location.assign("/admin") : logout())}
            >
              <LogOut />
            </button>
          )}
        </div>
      </div>
      <div className="admain">
        <div className="adBar">
          <button
            className="mobile"
            aria-label="Open menu"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <div className="trail">
            AmourKids <ChevronRight /> <b>{tab}</b>
          </div>
          <div className="adTools">
            <span className={"mode " + (demo ? "test" : "")}>
              <Database />
              {demo
                ? "Sample data"
                : live
                  ? "Supabase · Live"
                  : "Supabase · Checkout off"}
            </span>
            <button
              className="refresh"
              title="Refresh"
              aria-label="Refresh"
              onClick={reload}
              disabled={busy}
            >
              <RefreshCw className={busy ? "spin" : ""} />
            </button>
          </div>
        </div>
        <div className="adBody">
          <div className="titleRow">
            <div>
              <h1>{tab === "Delivery" ? "Delivery zones" : tab}</h1>
              <p>
                {tab === "Overview"
                  ? demo
                    ? "Explore sample orders and inventory. Changes stay on this browser."
                    : "Store performance · Algeria time"
                  : tab === "Orders"
                    ? "Track cash-on-delivery orders and shipments."
                    : tab === "Products"
                      ? "Manage catalogue details, availability and stock."
                      : "Set delivery fees by wilaya or agree on a fee by phone."}
              </p>
            </div>
            {tab === "Overview" ? (
              <div className="range">
                <CalendarDays />
                <select
                  aria-label="Date range"
                  value={days}
                  onChange={(e) => range(+e.target.value)}
                >
                  {[7, 14, 30].map((n) => (
                    <option value={n} key={n}>
                      Last {n} days
                    </option>
                  ))}
                </select>
              </div>
            ) : tab === "Orders" ? (
              <button
                className="aBtn"
                disabled={!filtered.length}
                onClick={() => download(filtered, names)}
              >
                <Download />
                Export CSV
              </button>
            ) : (
              <button
                className="aBtn mainBtn"
                disabled={!data}
                onClick={() => open({ table, row: null })}
              >
                <Plus />
                Add {table === "zones" ? "wilaya" : "product"}
              </button>
            )}
          </div>
          {error ? (
            <div role="alert" className="admCard problem">
              <TriangleAlert />
              <p>{error}</p>
              <button className="aBtn" onClick={reload}>
                Retry
              </button>
            </div>
          ) : !data ? (
            <p>Loading store…</p>
          ) : tab === "Overview" ? (
            <Overview {...{ data, days, go, names, open, store }} />
          ) : (
            <div className="admCard">
              <div className="filtersRow">
                <div className="find">
                  <Search />
                  <input
                    aria-label="Search"
                    type="search"
                    placeholder={"Search " + name + "…"}
                    value={query}
                    onChange={(e) => {
                      search(e.target.value);
                      expand(20);
                    }}
                  />
                </div>
                {table === "orders" && (
                  <select
                    aria-label="Order dates"
                    value={orderDays}
                    onChange={(e) => {
                      setOrderDays(+e.target.value);
                      expand(20);
                    }}
                  >
                    <option value="0">All dates</option>
                    {[7, 14, 30].map((n) => (
                      <option key={n} value={n}>
                        Last {n} days
                      </option>
                    ))}
                  </select>
                )}
                <select
                  aria-label="Filter"
                  value={filter}
                  onChange={(e) => {
                    select(e.target.value);
                    expand(20);
                  }}
                >
                  <option value="all">All {name}</option>
                  {filters.map((s) => (
                    <option value={s} key={s}>
                      {s === "low" ? "Low stock" : capitalize(s)}
                    </option>
                  ))}
                </select>
              </div>
              <Records rows={list} {...{ table, open, names, store }} />
              <div className="adFoot">
                {list.length} of {filtered.length} {name}
                {limit < filtered.length && (
                  <button className="aLink" onClick={() => expand(limit + 30)}>
                    Show more
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      {edit && (
        <Editor
          {...{ ...edit, store, data }}
          close={() => open(null)}
          saved={async () => {
            open(null);
            say("Changes saved");
            await reload();
          }}
        />
      )}
      {toast && (
        <div role="status" className="toast">
          <Check />
          {toast}
        </div>
      )}
    </div>
  );
}
function download(rows, zones) {
  const records = [
    [
      "Reference",
      "Date",
      "Customer",
      "Phone",
      "Wilaya",
      "Commune",
      "Method",
      "Address",
      "Items",
      "Subtotal DA",
      "Delivery DA",
      "Total DA",
      "Status",
      "Tracking",
    ],
    ...rows.map((r) => [
      r.reference,
      r.created_at,
      r.customer,
      r.phone,
      zones[r.zone],
      r.commune,
      r.method,
      r.address,
      r.items.map((i) => i.qty + " × " + i.title[1]).join(", "),
      r.subtotal ?? r.total - r.delivery_fee,
      r.delivery_fee ?? "Pending",
      r.total ?? "Pending",
      r.status,
      r.tracking_number,
    ]),
  ];
  const csv = records
    .map((row) =>
      row
        .map((value) => {
          let s = String(value ?? "");
          if (/^\s*[=+@-]/.test(s)) s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.download = "AmourKids-orders-" + day(Date.now()) + ".csv";
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function Status({ value }) {
  return (
    <span className={"status " + value}>
      <i />
      {capitalize(value)}
    </span>
  );
}
function Records({ table, rows, open, names, store }) {
  const labels = {
    orders: ["Order", "Customer", "Wilaya", "Status", "Total"],
    products: ["Product", "Price", "Pair price", "Stock", "Status"],
    zones: ["Wilaya", "Code", "Home", "Pickup", "Status"],
  }[table];
  if (!rows.length)
    return (
      <div className="emptyRows">
        No {table === "zones" ? "wilayas" : table} to display.
      </div>
    );
  return (
    <div className="adScroll">
      <table>
        <thead>
          <tr>
            {labels.map((l) => (
              <th key={l}>{l}</th>
            ))}
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const id = row[ids[table]],
              edit = () => open({ table, row });
            return (
              <tr key={id} onClick={edit}>
                {table === "orders" ? (
                  <>
                    <td>
                      <button className="rowName">{id}</button>
                      <small>
                        {dateLabel(row.created_at, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </small>
                    </td>
                    <td>
                      <b>{row.customer}</b>
                      <small>{row.phone}</small>
                    </td>
                    <td>{names[row.zone] || row.zone}</td>
                    <td>
                      <Status value={row.status} />
                    </td>
                    <td>
                      <b>{cash(row.total ?? row.subtotal)}</b>
                      {row.total == null && (
                        <small>
                          {row.status === "cancelled"
                            ? "Subtotal"
                            : "Delivery pending"}
                        </small>
                      )}
                    </td>
                  </>
                ) : (
                  <>
                    <td>
                      <button className="rowName">
                        {table === "products" && (
                          <img src={store.image(row.images[0])} alt="" />
                        )}
                        <span>
                          {row.title[1]}
                          <small dir="rtl">{row.title[0]}</small>
                        </span>
                      </button>
                    </td>
                    {table === "products" ? (
                      <>
                        <td>{cash(row.price)}</td>
                        <td>{row.pair_price ? cash(row.pair_price) : "—"}</td>
                        <td>
                          <b className={row.stock < 10 ? "low" : ""}>
                            {row.stock}
                          </b>
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{row.code}</td>
                        <td>
                          {row.quote_by_phone
                            ? "By phone"
                            : row.home === null
                              ? "—"
                              : cash(row.home)}
                        </td>
                        <td>
                          {row.quote_by_phone
                            ? "By phone"
                            : row.desk === null
                              ? "—"
                              : cash(row.desk)}
                        </td>
                      </>
                    )}
                    <td>
                      <Status value={row.active ? "active" : "inactive"} />
                    </td>
                  </>
                )}
                <td>
                  <ChevronRight />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
function Overview({ data, days, go, names, open, store }) {
  const dates = Array.from({ length: days }, (_, i) =>
    day(Date.now() - (days - i - 1) * 86400000),
  );
  const rows = data.orders.filter((o) => dates.includes(day(o.created_at)));
  const confirmations = data.orders.filter(
    (o) => o.first_confirmed_at && dates.includes(day(o.first_confirmed_at)),
  ).length;
  const shipped = rows.filter((o) => o.status === "delivered");
  const pending = data.orders.filter((o) => o.status === "pending");
  const low = data.products.filter((p) => p.stock < 10 && p.active);
  const amount = shipped.reduce((s, x) => s + x.total - x.delivery_fee, 0);
  const cards = [
    [
      "Delivered sales",
      cash(amount),
      Wallet,
      "mint",
      () => go("Orders", "delivered", days),
      "Excludes delivery fees",
    ],
    [
      "Orders placed",
      rows.length,
      ShoppingBag,
      "lilac",
      () => go("Orders", "all", days),
      days + " days",
    ],
    [
      "To confirm",
      pending.length,
      Clock3,
      "honey",
      () => go("Orders", "pending"),
      "All pending orders",
    ],
    [
      "Low stock",
      low.length,
      Package,
      "rose",
      () => go("Products", "low"),
      "Under 10 units",
    ],
  ];
  let pct = 0;
  const parts = statuses.map((s) => {
    const n = rows.filter((o) => o.status === s).length,
      start = pct;
    pct += (100 * n) / (rows.length || 1);
    return { s, n, sector: colors[s] + " " + start + "% " + pct + "%" };
  });
  return (
    <>
      <div className="metrics">
        {cards.map(([label, num, Icon, c, click, tip]) => (
          <button className="admCard metric" onClick={click} key={label}>
            <div>
              <span className={"glyph " + c}>
                <Icon />
              </span>
              {label}
            </div>
            <strong>{num}</strong>
            <small>{tip}</small>
          </button>
        ))}
      </div>
      <div className="insights">
        <div className="admCard plot">
          <div className="adHeading">
            <h2>Sales trend</h2>
            <small>DA · by order date</small>
          </div>
          <Chart dates={dates} rows={shipped} />
        </div>
        <div className="admCard breakdown">
          <div className="adHeading">
            <h2>Order status</h2>
          </div>
          <div className="split">
            <div
              className="ring"
              style={{
                background: rows.length
                  ? "conic-gradient(" +
                    parts.map((p) => p.sector).join(",") +
                    ")"
                  : "#edf1f2",
              }}
            >
              <div>
                <b>{rows.length}</b>
                <small>Orders</small>
              </div>
            </div>
            <div className="legend">
              {parts.map(({ s, n }) => (
                <button key={s} onClick={() => go("Orders", s, days)}>
                  <i style={{ background: colors[s] }} />
                  {capitalize(s)}
                  <b>{n}</b>
                </button>
              ))}
            </div>
          </div>
          <div className="confirmationCount">
            <span>First confirmations · {days} days</span>
            <strong>{confirmations}</strong>
          </div>
        </div>
      </div>
      <div className="admCard">
        <div className="adHeading">
          <h2>Recent orders</h2>
          <button className="aLink" onClick={() => go("Orders")}>
            View all <ArrowRight />
          </button>
        </div>
        <Records
          table="orders"
          rows={data.orders.slice(0, 5)}
          {...{ names, open, store }}
        />
      </div>
    </>
  );
}
function Chart({ dates, rows }) {
  const [hover, focus] = useState(null);
  const values = dates.map((d) =>
    rows.reduce(
      (sum, r) =>
        sum + (day(r.created_at) === d ? r.total - r.delivery_fee : 0),
      0,
    ),
  );
  const step = Math.max(1000, Math.ceil(Math.max(...values) / 4000) * 1000);
  const x = (i) => (i * 540) / (values.length - 1),
    y = (n) => 172 - (n / step) * 40;
  const path = values.reduce(
    (str, n, i) =>
      i === 0
        ? "M0 " + y(n)
        : str +
          " C" +
          (x(i - 1) + x(i)) / 2 +
          " " +
          y(values[i - 1]) +
          " " +
          (x(i - 1) + x(i)) / 2 +
          " " +
          y(n) +
          " " +
          x(i) +
          " " +
          y(n),
    "",
  );
  return (
    <div className="chart">
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          className="gridline"
          key={i}
          style={{ top: y(i * step) / 1.8 + "%" }}
        >
          <span>{i ? (step * i) / 1000 + "k" : "0"}</span>
        </div>
      ))}
      <svg
        viewBox="0 0 540 180"
        preserveAspectRatio="none"
        role="img"
        aria-label="Daily delivered merchandise sales"
      >
        <defs>
          <linearGradient id="greenFade" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#1ab6a0" stopOpacity=".28" />
            <stop offset="1" stopColor="#1ab6a0" stopOpacity=".015" />
          </linearGradient>
        </defs>
        <path d={path + " L540 172 L0 172Z"} fill="url(#greenFade)" />
        <path
          d={path}
          stroke="#00877a"
          strokeWidth="3.5"
          vectorEffect="non-scaling-stroke"
          fill="none"
        />
      </svg>
      {values.map((n, i) => (
        <button
          className="dayPoint"
          key={dates[i]}
          aria-label={dateLabel(dates[i]) + ", " + cash(n)}
          onMouseEnter={() => focus(i)}
          onMouseLeave={() => focus(null)}
          onFocus={() => focus(i)}
          onBlur={() => focus(null)}
          onClick={() => focus(i)}
          style={{ left: x(i) / 5.4 + "%", width: 100 / values.length + "%" }}
        >
          {(dates.length === 7 || hover === i) && (
            <i style={{ top: y(n) / 1.8 + "%" }} />
          )}
          {hover === i && (
            <strong
              style={{
                top: y(n) / 1.8 + "%",
                transform:
                  "translate(" + (-i / (values.length - 1)) * 100 + "%, -125%)",
              }}
            >
              {dateLabel(dates[i])} · {cash(n)}
            </strong>
          )}
          {Array.from({ length: 7 }, (_, j) =>
            Math.round((j * (dates.length - 1)) / 6),
          ).includes(i) && <small>{dateLabel(dates[i])}</small>}
        </button>
      ))}
    </div>
  );
}
