import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getLocalUser } from "@/lib/auth";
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
  const user = await getLocalUser();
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
    if (!HOP_BY_HOP.has(key)) outHeaders.set(key, value);
  });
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
