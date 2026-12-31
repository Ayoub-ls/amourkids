// Keep the server token in the ignored environment file. Only the fingerprint is deployed.
import { randomBytes, createHash } from "node:crypto";
import { readFileSync, appendFileSync, writeFileSync } from "node:fs";
const file = ".env.local";
const env = readFileSync(file, "utf8");
let token = env.match(/^CHECKOUT_SERVER_TOKEN=(.*)$/m)?.[1].trim();
if (token === undefined) {
  token = randomBytes(32).toString("hex");
  appendFileSync(file, "\nCHECKOUT_SERVER_TOKEN=" + token + "\n");
}
if (!/^[a-f0-9]{64}$/.test(token))
  throw Error("Check the local checkout token setting");
const digest = createHash("sha256").update(token).digest("hex");
writeFileSync(
  "supabase/functions/amour-checkout/fingerprint.js",
  'export const fingerprint = "' + digest + '";\n',
);
