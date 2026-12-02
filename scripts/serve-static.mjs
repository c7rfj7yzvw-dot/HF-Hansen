import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const root = join(process.cwd(), "out");
const port = Number(process.env.PORT || 3847);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

function fileFor(pathname) {
  const cleaned = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, "");
  const relative = cleaned.replace(/^[/\\]+/, "");
  return join(root, relative);
}

async function readStatic(pathname) {
  const direct = fileFor(pathname);
  try {
    const info = await stat(direct);
    if (info.isFile()) return direct;
  } catch {
    /* try index */
  }
  const index = fileFor(pathname.endsWith("/") ? `${pathname}index.html` : `${pathname}/index.html`);
  await stat(index);
  return index;
}

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  if (url.pathname.includes("..")) {
    response.writeHead(400);
    response.end("Bad path");
    return;
  }
  try {
    const file = await readStatic(decodeURIComponent(url.pathname));
    const body = await readFile(file);
    response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Ikke funnet");
  }
}).listen(port, "0.0.0.0", () => {
  console.log(`Maestro static http://127.0.0.1:${port}`);
});
