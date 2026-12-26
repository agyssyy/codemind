import { prisma, ensureDatabase } from "./db";

// Single-user local mode for now. The User model is already in place so a real
// auth layer (sessions / OAuth) can be added before any multi-user deployment.
const LOCAL_EMAIL = "local@codemind.app";

let cached: { id: string } | null = null;

export async function getLocalUser() {
  if (cached) return cached;
  await ensureDatabase();
  const user = await prisma.user.upsert({
    where: { email: LOCAL_EMAIL },
    update: {},
    create: { email: LOCAL_EMAIL, name: "Local developer" },
    select: { id: true },
  });
  cached = user;
  return user;
}

export async function logActivity(kind: string, message: string, projectId?: string | null) {
  await prisma.activity.create({ data: { kind, message, projectId: projectId ?? null } });
}
