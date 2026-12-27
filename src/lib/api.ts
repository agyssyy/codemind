import { NextResponse } from "next/server";
import { WorkspaceError } from "./workspace";
import { getCurrentUser, type SessionUser } from "./auth";
import { prisma } from "./db";

export class HttpError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export function jsonError(err: unknown, fallbackStatus = 500) {
  if (err instanceof WorkspaceError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const message = err instanceof Error ? err.message : "Unexpected error";
  const status = (err as { code?: string })?.code === "ENOENT" ? 404 : fallbackStatus;
  return NextResponse.json({ error: message }, { status });
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

// Every API route must know who is asking. Throws 401 when there is no session.
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError("Sign in required", 401);
  return user;
}

// Ensures the project exists and belongs to the signed-in user.
export async function requireProject(id: string, userId: string) {
  const project = await prisma.project.findFirst({ where: { id, ownerId: userId } });
  if (!project) throw new HttpError("Project not found", 404);
  return project;
}

// Ownership check for a terminal session / process id via its project.
export async function ownsProjectId(projectId: string, userId: string): Promise<boolean> {
  const project = await prisma.project.findFirst({ where: { id: projectId, ownerId: userId }, select: { id: true } });
  return Boolean(project);
}

export function unauthorized() {
  return NextResponse.json({ error: "Sign in required" }, { status: 401 });
}
