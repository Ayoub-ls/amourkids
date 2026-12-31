import { readFileSync, readdirSync } from "node:fs";
import { db } from "../server/store.js";
const bucket = db().storage.from("amourkids");
for (const f of readdirSync("public/media")) {
  const contentType = {
    webp: "image/webp",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    mp4: "video/mp4",
  }[f.split(".").pop()];
  if (!contentType) continue;
  const { error } = await bucket.upload(f, readFileSync("public/media/" + f), {
    contentType,
    cacheControl: "3600",
    upsert: false,
  });
  if (error) {
    if (Number(error.statusCode) === 409) {
      console.log("Already present", f);
      continue;
    }
    throw Error(f + " upload failed: " + error.message);
  }
  console.log("Uploaded", f);
}
