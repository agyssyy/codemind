// CodeMind server: Next.js plus a websocket proxy so the preview iframe can
// carry the dev server's HMR socket (Vite / Next) through the same origin.
import { createServer } from "node:http";
import { parse } from "node:url";
import { spawnSync } from "node:child_process";
import path from "node:path";
import net from "node:net";
import next from "next";

// Terminal toolchain (~800 MB: node, npm, tsc, opencode, python, tree, git).
// Installed on start if missing; skipped where it cannot work (serverless).
if (!process.env.VERCEL && !process.env.CODEMIND_SKIP_TOOLCHAIN_BOOTSTRAP) {
  const bootstrap = path.join(process.cwd(), "scripts", "bootstrap-tools.mjs");
  const result = spawnSync(process.execPath, [bootstrap], { stdio: "inherit" });
  if (result.status !== 0) console.warn("[tools] toolchain bootstrap did not complete; terminals may lack tools");
}

const port = Number(process.env.CODEMIND_PORT || process.env.PORT || 3000);
const hostname = process.env.HOST || "0.0.0.0";
const dev = process.env.NODE_ENV !== "production";

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// projectId -> upstream dev server port, kept in sync by the devserver routes
// through this global (same process).
const registry = (globalThis.__codemindWsRegistry ||= new Map());

await app.prepare();

const server = createServer((req, res) => {
  handle(req, res, parse(req.url, true));
});

server.on("upgrade", (req, socket, head) => {
  const url = parse(req.url || "", true);
  const match = url.pathname?.match(/^\/api\/projects\/([a-zA-Z0-9_-]+)\/preview\/?(.*)$/);
  if (!match) {
    socket.destroy();
    return;
  }
  const [, projectId] = match;
  const upstreamPort = registry.get(projectId);
  if (!upstreamPort) {
    socket.destroy();
    return;
  }
  const upstream = net.connect(upstreamPort, "127.0.0.1", () => {
    const pathPart = match[2] ? `/${match[2]}` : "/";
    let raw = `GET ${pathPart}${url.search || ""} HTTP/1.1\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const key = req.rawHeaders[i];
      const value = req.rawHeaders[i + 1];
      if (key.toLowerCase() === "host") raw += `Host: 127.0.0.1:${upstreamPort}\r\n`;
      else raw += `${key}: ${value}\r\n`;
    }
    raw += "\r\n";
    upstream.write(raw);
    if (head && head.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
});

server.listen(port, hostname, () => {
  console.log(`CodeMind ready on http://${hostname === "0.0.0.0" ? "localhost" : hostname}:${port}`);
});
