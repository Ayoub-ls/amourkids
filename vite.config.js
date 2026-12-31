import { defineConfig, loadEnv } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { readFileSync, readdirSync } from "node:fs";
function api(server) {
  server.middlewares.use(async (req, res, next) => {
    const path = req.url.split("?")[0];
    if (!["/api/catalog", "/api/orders", "/api/admin-config"].includes(path))
      return next();
    try {
      const handler =
        path === "/api/admin-config"
          ? await import("./api/admin-config.js")
          : path === "/api/catalog"
            ? await import("./api/catalog.js")
            : await import("./api/orders.js");
      await handler.default(req, res);
    } catch (e) {
      console.error(e.message);
      res.statusCode = 500;
      res.end("{}");
    }
  });
}
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""), {});
  const offline = mode === "offline";
  const media = offline
    ? Object.fromEntries(
        readdirSync("public/media")
          .filter((f) => f.endsWith(".webp") || f === "book-vsl.mp4")
          .map((f) => [
            f,
            (f.endsWith(".mp4")
              ? "data:video/mp4;base64,"
              : "data:image/webp;base64,") +
              readFileSync("public/media/" + f, "base64"),
          ]),
      )
    : {};
  return {
    define: {
      __OFFLINE__: JSON.stringify(offline),
      __MEDIA__: JSON.stringify(media),
      __BUNDLED_MEDIA__: JSON.stringify(readdirSync("public/media")),
    },
    plugins: offline
      ? [viteSingleFile()]
      : [
          {
            name: "local-api",
            configureServer: api,
            configurePreviewServer: api,
          },
        ],
    build: offline ? { outDir: "preview", copyPublicDir: false } : {},
  };
});
