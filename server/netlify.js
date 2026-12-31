// Reuse the checkout handlers, including validation and server-calculated prices.
import { Readable } from "node:stream";
export function adapt(handler) {
  return async function handle(request) {
    const { method, headers } = request;
    if (method === "POST") {
      if (headers.get("sec-fetch-site") === "cross-site")
        return new Response(null, { status: 403 });
      if (Number(headers.get("content-length")) > 8192)
        return new Response(null, { status: 413 });
    }
    const req = request.body
      ? Readable.fromWeb(request.body)
      : Readable.from([]);
    req.method = method;
    req.headers = {
      ...Object.fromEntries(headers),
      host: new URL(request.url).host,
    };
    let init, result;
    const res = {
      writeHead(status, headers) {
        init = { status, headers };
      },
      end(body) {
        result = new Response(body, init);
      },
    };
    await handler(req, res);
    return result;
  };
}
