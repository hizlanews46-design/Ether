import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import gateway from "../api/gateway";
import checkout from "../api/checkout";
import billing from "../api/webhooks/billing";
import { closeDb, pingDb } from "../db/index";

type Handler = (req: Request) => Promise<Response>;

const routes: Record<string, Handler> = {
  "/api/gateway": gateway,
  "/api/checkout": checkout,
  "/api/webhooks/billing": billing,
};

const ROOT = resolve(process.env.STATIC_DIR ?? "dist");
const PORT = Number(process.env.PORT ?? 3000);
const MAX_BODY = 6 * 1024 * 1024;
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2",
  ".png": "image/png", ".ico": "image/x-icon", ".txt": "text/plain",
};

function toRequest(req: IncomingMessage, ac: AbortController): Request {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
  }
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  let received = 0;
  if (hasBody) {
    req.on("data", (c: Buffer) => {
      received += c.length;
      if (received > MAX_BODY) req.destroy();
    });
  }
  return new Request(url, {
    method: req.method,
    headers,
    signal: ac.signal,
    body: hasBody ? (Readable.toWeb(req) as unknown as ReadableStream) : undefined,
    duplex: "half",
  } as RequestInit);
}

const waitFor = (res: ServerResponse, ev: "drain" | "close"): Promise<void> =>
  new Promise<void>((ok) => { res.once(ev, () => ok()); });

async function send(res: ServerResponse, r: Response, ac: AbortController): Promise<void> {
  res.statusCode = r.status;
  r.headers.forEach((v, k) => res.setHeader(k, v));
  res.flushHeaders();
  if (!r.body) { res.end(); return; }
  const reader = r.body.getReader();
  res.on("close", () => {
    if (!res.writableFinished) {
      ac.abort();
      void reader.cancel().catch(() => undefined);
    }
  });
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done || res.destroyed) break;
      if (!res.write(value)) await Promise.race([waitFor(res, "drain"), waitFor(res, "close")]);
    }
  } catch { /* client gone or upstream aborted */ }
  if (!res.writableEnded) res.end();
}

function serveStatic(req: IncomingMessage, res: ServerResponse): void {
  const path = decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/");
  let file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT)) { res.statusCode = 403; res.end(); return; }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(ROOT, "index.html");
  const immutable = file.startsWith(join(ROOT, "assets"));
  res.setHeader("content-type", MIME[extname(file)] ?? "application/octet-stream");
  res.setHeader("cache-control", immutable ? "public, max-age=31536000, immutable" : "no-cache");
  createReadStream(file).on("error", () => { res.statusCode = 500; res.end(); }).pipe(res);
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/healthz") {
    if (url.searchParams.get("db") === "1") {
      void pingDb().then((ok) => { res.statusCode = ok ? 200 : 503; res.end(ok ? "ok" : "db_unavailable"); });
      return;
    }
    res.statusCode = 200;
    res.end("ok");
    return;
  }
  const handler = routes[url.pathname];
  if (!handler) { serveStatic(req, res); return; }
  const ac = new AbortController();
  res.on("close", () => { if (!res.writableFinished) ac.abort(); });
  handler(toRequest(req, ac))
    .then((r) => send(res, r, ac))
    .catch(() => {
      if (!res.headersSent) { res.statusCode = 500; res.setHeader("content-type", "application/json"); }
      res.end('{"error":"internal"}');
    });
});

server.requestTimeout = 0;
server.headersTimeout = 20_000;
server.listen(PORT, "0.0.0.0", () => console.log(`aether-desk listening on :${PORT}`));

const shutdown = (): void => {
  server.close(() => { void closeDb().finally(() => process.exit(0)); });
  setTimeout(() => process.exit(0), 25_000).unref();
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
