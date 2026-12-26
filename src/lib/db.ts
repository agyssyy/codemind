import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ log: ["error"] });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

// Kept for existing call sites. The schema is created with `prisma db push`
// during deployment, so there is nothing to bootstrap at runtime.
export function ensureDatabase(): Promise<void> {
  return Promise.resolve();
}
