import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleApi, methodNotAllowed } from "./routes.js";

const projectRoot = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const frontendRoot = resolve(projectRoot, "frontend");
const sharedRoot = resolve(projectRoot, "shared");
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";

const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".txt", "text/plain; charset=utf-8"]
]);

function addSecurityHeaders(response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  response.setHeader("Permissions-Policy", "camera=(), geolocation=(), microphone=()");
  response.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
}

function resolveAssetPath(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  const isShared = decoded === "/shared" || decoded.startsWith("/shared/");
  const base = isShared ? sharedRoot : frontendRoot;
  let relative = isShared ? decoded.slice("/shared".length) : decoded;
  if (!relative || relative === "/") relative = "/index.html";
  const candidate = resolve(base, `.${relative}`);
  if (candidate !== base && !candidate.startsWith(`${base}${sep}`)) return null;
  return candidate;
}

async function serveAsset(request, response, pathname) {
  const filePath = resolveAssetPath(pathname);
  if (!filePath) {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Invalid path");
    return;
  }
  try {
    const content = await readFile(filePath);
    addSecurityHeaders(response);
    response.setHeader("Content-Type", contentTypes.get(extname(filePath).toLowerCase()) || "application/octet-stream");
    response.setHeader("Cache-Control", extname(filePath) === ".html" ? "no-cache" : "public, max-age=300");
    response.writeHead(200);
    response.end(request.method === "HEAD" ? undefined : content);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" });
    response.end("Page not found");
  }
}

const server = createServer(async (request, response) => {
  let url;
  try {
    url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  } catch {
    response.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ error: "Invalid request URL." }));
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    addSecurityHeaders(response);
    if (request.method !== "GET" && request.method !== "POST") {
      methodNotAllowed(response);
      return;
    }
    await handleApi(request, response, url);
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { "Content-Type": "text/plain; charset=utf-8", "Allow": "GET, HEAD" });
    response.end("Method not allowed");
    return;
  }
  await serveAsset(request, response, url.pathname);
});

server.listen(port, host, () => {
  process.stdout.write(`SoraSignals demo server listening at http://${host}:${port}\n`);
  process.stdout.write("Sample data only. This server does not connect to exchanges or send alerts.\n");
});

