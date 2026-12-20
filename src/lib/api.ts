import { NextResponse } from "next/server";
import { WorkspaceError } from "./workspace";

export function jsonError(err: unknown, fallbackStatus = 500) {
  if (err instanceof WorkspaceError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const message = err instanceof Error ? err.message : "Unexpected error";
  const status = (err as { code?: string })?.code === "ENOENT" ? 404 : fallbackStatus;
  return NextResponse.json({ error: message }, { status });
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}
