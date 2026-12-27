import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { prisma, ensureDatabase } from "./db";
import bcrypt from "bcryptjs";

const COOKIE = "codemind_session";
const MAX_AGE = 60 * 60 * 24 * 30;

function secret(): string {
  return process.env.CODEMIND_SECRET || "codemind-dev-secret-change-me";
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function createSessionToken(userId: string, expiresAt: number): string {
  const payload = `${userId}.${expiresAt}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, expiresAtRaw, signature] = parts;
  const expiresAt = Number(expiresAtRaw);
  if (!userId || !Number.isFinite(expiresAt) || expiresAt < Date.now()) return null;
  const expected = sign(`${userId}.${expiresAtRaw}`);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return userId;
}

export async function setSessionCookie(userId: string) {
  const expiresAt = Date.now() + MAX_AGE * 1000;
  const jar = await cookies();
  jar.set(COOKIE, createSessionToken(userId, expiresAt), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
}

// Returns the signed-in user from the session cookie, or null.
export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const userId = verifySessionToken(token);
  if (!userId) return null;
  await ensureDatabase();
  return prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true } });
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function logActivity(kind: string, message: string, projectId?: string | null, userId?: string | null) {
  let uid = userId ?? null;
  if (!uid && projectId) {
    const project = await prisma.project.findUnique({ where: { id: projectId }, select: { ownerId: true } });
    uid = project?.ownerId ?? null;
  }
  await prisma.activity.create({ data: { kind, message, projectId: projectId ?? null, userId: uid } });
}
