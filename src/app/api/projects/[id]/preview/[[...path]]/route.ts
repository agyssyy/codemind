import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/api";
import { devServerRegistry } from "@/lib/server/dev-server";
import { isPortOpen } from "@/lib/server/ports";

export const dynamic = "force-dynamic";

const HOP_BY_HOP = new Set([
  "connection", "keep-alive", "transfer-encoding", "upgrade", "proxy-authenticate",
  "proxy-authorization", "te", "trailer", "content-encoding", "content-length",
]);

// Reverse-proxies the project's real dev server so the preview iframe runs on the
// same origin. Websocket upgrades (Vite/Next HMR) are handled in server.mjs.
async function proxy(req: NextRequest, params: Promise<{ id: string; path?: string[] }>) {
  const { id, path = [] } = await params;
  let user;
  try {
    user = await requireUser();
  } catch {
    return new NextResponse("Sign in required", { status: 401 });
  }
  const project = await prisma.project.findFirst({ where: { id, ownerId: user.id } });
  if (!project) return new NextResponse("Project not found", { status: 404 });

  const server = devServerRegistry.get(id);
  if (!server || server.status === "stopped") {
    return new NextResponse("Dev server is not running", { status: 503 });
  }
  if (!(await isPortOpen(server.port))) {
    return new NextResponse("Dev server is starting…", { status: 503 });
  }

  const target = new URL(req.url);
  const base = `/api/projects/${id}/preview`;
  const upstreamUrl = `http://127.0.0.1:${server.port}/${path.join("/")}${target.search}`;
  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (!HOP_BY_HOP.has(key) && key !== "host" && key !== "accept-encoding") headers.set(key, value);
  });
  headers.set("accept-encoding", "identity");

  const hasBody = !["GET", "HEAD"].includes(req.method);
  const upstream = await fetch(upstreamUrl, {
    method: req.method,
    headers,
    body: hasBody ? await req.arrayBuffer() : undefined,
    redirect: "manual",
  }).catch(() => null);

  if (!upstream) return new NextResponse("Dev server did not respond", { status: 502 });

  const outHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    if (HOP_BY_HOP.has(key)) return;
    // Upstream redirects point at the dev server root; keep them under the proxy.
    if (key === "location" && value.startsWith("/") && !value.startsWith("//") && !value.startsWith(base)) {
      outHeaders.set(key, `${base}${value}`);
      return;
    }
    outHeaders.set(key, value);
  });

  const contentType = upstream.headers.get("content-type") ?? "";

  // HTML: add a <base> so relative URLs resolve under the proxy, and rewrite
  // root-absolute URLs (/styles.css, /src/main.jsx) to the proxy prefix.
  if (contentType.includes("text/html")) {
    let html = await upstream.text();
    const prefix = (value: string) =>
      value.startsWith("/") && !value.startsWith("//") && !value.startsWith(base) && !value.startsWith("/api/")
        ? `${base}${value}`
        : value;
    html = html.replace(/\b(src|href|action|poster)="([^"]+)"/g, (_, attr, val) => `${attr}="${prefix(val)}"`);
    if (html.includes("<head>")) {
      html = html.replace("<head>", `<head><base href="${base}/">`);
    } else {
      html = `<base href="${base}/">` + html;
    }
    outHeaders.set("content-type", "text/html; charset=utf-8");
    return new NextResponse(html, { status: upstream.status, headers: outHeaders });
  }

  // CSS: rewrite url(/...) and @import "/..." so assets load through the proxy.
  if (contentType.includes("text/css")) {
    let css = await upstream.text();
    css = css.replace(/url\(\s*(["']?)\/(?!\/|api\/)/g, (_m, q) => `url(${q}${base}/`);
    outHeaders.set("content-type", "text/css; charset=utf-8");
    return new NextResponse(css, { status: upstream.status, headers: outHeaders });
  }

  return new NextResponse(upstream.body, { status: upstream.status, headers: outHeaders });
}

type Ctx = { params: Promise<{ id: string; path?: string[] }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  return proxy(req, ctx.params);
}
export async function POST(req: NextRequest, ctx: Ctx) {
  return proxy(req, ctx.params);
}
export async function PUT(req: NextRequest, ctx: Ctx) {
  return proxy(req, ctx.params);
}
export async function PATCH(req: NextRequest, ctx: Ctx) {
  return proxy(req, ctx.params);
}
export async function DELETE(req: NextRequest, ctx: Ctx) {
  return proxy(req, ctx.params);
}
export async function HEAD(req: NextRequest, ctx: Ctx) {
  return proxy(req, ctx.params);
}
