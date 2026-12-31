import { writeFileSync } from "node:fs";
import { products, zones } from "../src/data.js";
const sql = (x) =>
  typeof x === "string"
    ? "'" + x.replaceAll("'", "''") + "'"
    : Array.isArray(x)
      ? "array[" + x.map(sql).join(",") + "]"
      : String(x);
function insert(table, rows) {
  const keys = Object.keys(rows[0]);
  return (
    "insert into public." +
    table +
    " (" +
    keys.join(",") +
    ") values\n" +
    rows
      .map((row) => "(" + keys.map((k) => sql(row[k])).join(",") + ")")
      .join(",\n") +
    "\non conflict do nothing;\n"
  );
}
writeFileSync(
  "supabase/templates.sql",
  "-- Inactive examples only. Replace sample data before activating. Prices in whole DZD.\n" +
    insert("products", products) +
    insert(
      "delivery_zones",
      zones.map(({ code, title }) => ({ code, title })),
    ),
);
