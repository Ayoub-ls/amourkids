import React, { useEffect, useState, useRef } from "react";
import { X, Check, Upload, Phone, MapPin, Trash2 } from "lucide-react";
import { topics, lineTotal } from "../data";
import { cash, dateLabel, transitions, message } from "./store";
const blank = {
  products: {
    id: "",
    position: 0,
    active: false,
    title: ["", ""],
    tip: ["", ""],
    description: ["", ""],
    min_age: 3,
    max_age: 7,
    images: [],
    price: 0,
    pair_price: null,
    video: null,
    stock: 0,
    topic: 1,
  },
  zones: {
    quote_by_phone: false,
    code: "",
    title: ["", ""],
    home: null,
    desk: null,
    active: false,
  },
};
const names = { products: "product", orders: "order", zones: "wilaya" };
const optional = (n) => (n === "" ? null : Number(n));
export default function Editor({ table, row, store, data, close, saved }) {
  const dialog = useRef(null),
    [value, set] = useState(row || blank[table]),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const update = (key, v) => {
    set((prev) => ({ ...prev, [key]: v }));
    fail("");
  };
  const isOrder = table === "orders",
    isProduct = table === "products";
  useEffect(() => {
    const d = dialog.current;
    d.showModal();
    return () => d.close();
  }, []);
  function field(key, label, props = {}, parse = (v) => v) {
    return (
      <label>
        {label}
        <input
          name={key}
          value={value[key] ?? ""}
          onChange={(e) => update(key, parse(e.target.value))}
          {...props}
        />
      </label>
    );
  }
  function amount(k, label, required = false, min = 0, max = 1000000) {
    return field(
      k,
      label,
      {
        type: "number",
        required,
        min,
        max,
        placeholder: required ? "0" : "Not offered",
      },
      optional,
    );
  }
  function local(k, label) {
    return (
      <div className="two">
        {["Daridja", "French"].map((lang, i) => {
          const Input = k === "title" ? "input" : "textarea";
          return (
            <label key={i}>
              {label} · {lang}
              <Input
                name={k + i}
                required={k === "title"}
                maxLength={k === "title" ? 120 : 600}
                dir={i ? "ltr" : "rtl"}
                value={value[k][i]}
                onChange={(e) => {
                  const a = [...value[k]];
                  a[i] = e.target.value;
                  update(k, a);
                }}
              />
            </label>
          );
        })}
      </div>
    );
  }
  async function attach(file, video) {
    if (!file) return;
    wait(true);
    fail("");
    try {
      const path = await store.upload(file);
      if (video) update("video", path);
      else update("images", [...value.images, path]);
    } catch {
      fail("Upload failed. Use JPG, PNG, WebP or MP4 up to 50 MB.");
    } finally {
      wait(false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!isOrder && value.title.some((s) => !s.trim()))
      return fail("Please enter both names.");
    if (isProduct && !value.images.length)
      return fail("Add a product photo first.");
    if (
      table === "zones" &&
      value.active &&
      !value.quote_by_phone &&
      value.home === null &&
      value.desk === null
    )
      return fail(
        "Enter a fee for at least one delivery method before enabling this wilaya.",
      );
    if (
      isOrder &&
      value.status !== row.status &&
      ["cancelled", "returned"].includes(value.status) &&
      !confirm(
        value.status === "cancelled"
          ? "Cancel this order and restore its reserved stock?"
          : "Mark this order returned? Inspect it before changing stock manually.",
      )
    )
      return;
    if (isOrder && value.status === "confirmed" && value.delivery_fee == null)
      return fail(
        "Enter the delivery fee agreed by phone. Use 0 only for free delivery.",
      );
    let changes = {};
    if (isOrder)
      changes = {
        status: value.status,
        ...(value.delivery_fee !== row.delivery_fee &&
        value.status !== "cancelled"
          ? { delivery_fee: value.delivery_fee }
          : {}),
        tracking_number: value.tracking_number?.trim() || null,
      };
    else {
      const keys = isProduct
        ? [
            "id",
            "title",
            "tip",
            "description",
            "min_age",
            "max_age",
            "price",
            "pair_price",
            "images",
            "video",
            "position",
            "stock",
            "topic",
            "active",
          ]
        : ["code", "title", "home", "desk", "quote_by_phone", "active"];
      for (const key of keys)
        if (!row || value[key] !== row[key]) changes[key] = value[key];
      if (!row && isProduct) changes.position = data.products.length;
    }
    if (!Object.keys(changes).length) return close();
    wait(true);
    fail("");
    try {
      await store.save(table, row, changes);
      await saved();
    } catch (e) {
      fail(message(e));
      wait(false);
    }
  }
  return (
    <dialog
      className="adminDrawer"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      aria-labelledby="editTitle"
    >
      <form onSubmit={submit}>
        <div className="adHeading">
          <h2 id="editTitle">
            {isOrder ? row.reference : (row ? "Edit " : "Add ") + names[table]}
          </h2>
          <button
            type="button"
            aria-label="Close editor"
            disabled={busy}
            onClick={close}
          >
            <X />
          </button>
        </div>
        <fieldset className="editBody" disabled={busy}>
          {isOrder ? (
            <>
              <p>
                {dateLabel(row.created_at, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}{" "}
                · Cash on delivery
              </p>
              <div className="recipient">
                <b>{row.customer}</b>
                <a href={store.demo ? undefined : "tel:" + row.phone}>
                  <Phone />
                  {row.phone}
                </a>
                <span>
                  <MapPin />
                  {row.address ? row.address + ", " : ""}
                  {row.commune} ·{" "}
                  {data.zones.find((z) => z.code === row.zone)?.title[1]}
                </span>
              </div>
              {!row.address && row.status === "pending" && (
                <p>
                  Confirm the{" "}
                  {row.method === "desk" ? "pickup agency" : "street address"}{" "}
                  by phone before dispatch.
                </p>
              )}
              <h3>Order summary</h3>
              {row.items.map((item) => (
                <div className="editorLine" key={item.id}>
                  <span>
                    {item.qty} × {item.title[1]}
                  </span>
                  <b>{cash(lineTotal(item))}</b>
                </div>
              ))}
              <div className="editorLine">
                <span>
                  {row.method === "desk" ? "Pickup" : "Home delivery"}
                </span>
                {value.delivery_fee == null
                  ? "Pending phone quote"
                  : cash(value.delivery_fee)}
              </div>
              <div className="editorLine total">
                <b>{value.delivery_fee == null ? "Subtotal" : "Total"}</b>
                <b>
                  {cash(
                    (row.subtotal ?? row.total - row.delivery_fee) +
                      (value.delivery_fee ?? 0),
                  )}
                </b>
              </div>
              {row.status === "pending" &&
                value.status !== "cancelled" &&
                (row.delivery_fee === null ||
                  data.zones.find((z) => z.code === row.zone)
                    ?.quote_by_phone) &&
                field(
                  "delivery_fee",
                  "Delivery fee agreed by phone (DA)",
                  {
                    placeholder: "Pending",
                    type: "number",
                    min: 0,
                    max: 1000000,
                    required: value.status === "confirmed",
                  },
                  optional,
                )}
              <label>
                Status
                <select
                  name="status"
                  value={value.status}
                  onChange={(e) => update("status", e.target.value)}
                >
                  {[row.status, ...transitions[row.status]].map((s) => (
                    <option value={s} key={s}>
                      {s[0].toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
              {field("tracking_number", "Tracking number", {
                maxLength: 100,
                placeholder: "Guepex tracking reference",
              })}
              {value.status === "returned" && (
                <p>Inspect returned items before adding them back to stock.</p>
              )}
            </>
          ) : (
            <>
              {isProduct ? (
                <>
                  {field("id", "Product ID", {
                    required: true,
                    pattern: "[a-z0-9\\-]{1,64}",
                    disabled: !!row,
                    placeholder: "example-toy",
                  })}
                  {local("title", "Name")}
                  <div className="two">
                    {amount("price", "Unit price (DA)", true, 1)}
                    {amount(
                      "pair_price",
                      "Two units (DA)",
                      false,
                      value.price,
                      value.price * 2,
                    )}
                  </div>
                  <div className="two">
                    {amount("stock", "Available units", true)}
                    <label>
                      Category
                      <select
                        name="topic"
                        value={value.topic}
                        onChange={(e) => update("topic", +e.target.value)}
                      >
                        {topics.slice(1).map((p, i) => (
                          <option key={i} value={i + 1}>
                            {p[1]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="two">
                    {amount("min_age", "Min. age", true, 0, 99)}
                    {amount("max_age", "Max. age", true, value.min_age, 99)}
                  </div>
                  {local("description", "Description")}
                  {local("tip", "Play tip")}
                  <h3>Product media</h3>
                  <div className="previews">
                    {value.images.map((f, i) => (
                      <div key={f}>
                        <img src={store.image(f)} alt={"Photo " + (i + 1)} />
                        <button
                          type="button"
                          aria-label={"Remove photo " + (i + 1)}
                          onClick={() =>
                            update(
                              "images",
                              value.images.filter((p) => p !== f),
                            )
                          }
                        >
                          <X />
                        </button>
                      </div>
                    ))}
                  </div>
                  {value.video && (
                    <div className="editorLine">
                      <a
                        className="aLink"
                        target="_blank"
                        rel="noreferrer"
                        href={store.image(value.video)}
                      >
                        Preview product video
                      </a>
                      <button
                        aria-label="Remove video"
                        type="button"
                        onClick={() => update("video", null)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  )}
                  {store.demo ? (
                    <label>
                      Sample photo
                      <select
                        aria-label="Sample photo"
                        value=""
                        onChange={(e) => {
                          if (e.target.value)
                            update("images", [...value.images, e.target.value]);
                        }}
                      >
                        <option value="">Choose an existing photo</option>
                        {__BUNDLED_MEDIA__
                          .filter(
                            (f) =>
                              f.endsWith(".webp") && !value.images.includes(f),
                          )
                          .map((f) => (
                            <option key={f}>{f}</option>
                          ))}
                      </select>
                    </label>
                  ) : (
                    <>
                      <p>
                        Uploads are public immediately. Removing a file here
                        only detaches it from the product.
                      </p>
                      <div className="two">
                        {[false, true].map((video) => (
                          <label className="upload" key={String(video)}>
                            <Upload />
                            {video ? "Upload video" : "Add photo"}
                            <input
                              type="file"
                              accept={
                                video
                                  ? "video/mp4"
                                  : "image/png,image/jpeg,image/webp"
                              }
                              onChange={(e) => {
                                attach(e.target.files[0], video);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        ))}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <>
                  {field("code", "Wilaya code", {
                    required: true,
                    pattern: "[0-9]{2,3}",
                    disabled: !!row,
                    placeholder: "01",
                  })}
                  {local("title", "Wilaya")}
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={!!value.quote_by_phone}
                      onChange={(e) => {
                        if (e.target.checked) {
                          update("home", null);
                          update("desk", null);
                        }
                        update("quote_by_phone", e.target.checked);
                      }}
                    />
                    Confirm delivery fees by phone
                  </label>
                  {value.quote_by_phone ? (
                    <p>
                      Customers can request home delivery or pickup. Agree on
                      the fee by phone before confirming the order.
                    </p>
                  ) : (
                    <>
                      <div className="two">
                        {amount("home", "Home (DA)")}
                        {amount("desk", "Pickup (DA)")}
                      </div>
                      <p>
                        Leave a fee blank for unavailable delivery. Enter zero
                        for free delivery.
                      </p>
                    </>
                  )}
                </>
              )}
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={value.active}
                  onChange={(e) => update("active", e.target.checked)}
                />
                {isProduct ? "Active in catalogue" : "Enable delivery"}
              </label>
            </>
          )}
        </fieldset>
        <div className="editFooter">
          {error && <p role="alert">{error}</p>}
          <div>
            <button
              type="button"
              className="aBtn"
              onClick={close}
              disabled={busy}
            >
              Close
            </button>
            <button type="submit" className="aBtn mainBtn" disabled={busy}>
              <Check />
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
