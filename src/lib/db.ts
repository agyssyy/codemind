import { PrismaClient } from "@prisma/client";
import { dataDir } from "./server/runtime";
import { DDL } from "./server/schema";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function databaseUrl(): string | undefined {
  const fromEnv = process.env.DATABASE_URL;
  // An explicit non-file URL (e.g. Postgres) always wins.
  if (fromEnv && !fromEnv.startsWith("file:")) return fromEnv;
  // Serverless hosts have a read-only project dir: SQLite lives in the
  // writable data dir and is created lazily below.
  if (process.env.VERCEL) return `file:${dataDir()}/codemind.db`;
  return fromEnv;
}

function createClient(): PrismaClient {
  const url = databaseUrl();
  return new PrismaClient({
    log: ["error"],
    ...(url ? { datasources: { db: { url } } } : {}),
  });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

// On Vercel the build-time SQLite file does not survive, so create the schema
// in the writable data dir on first use. Locally, prisma/dev.db already exists.
const globalForBoot = globalThis as unknown as { codemindDbBooted?: Promise<void> };

export function ensureDatabase(): Promise<void> {
  if (!process.env.VERCEL) return Promise.resolve();
  globalForBoot.codemindDbBooted ??= (async () => {
    for (const statement of DDL.split(";").map((s) => s.trim()).filter(Boolean)) {
      await prisma.$executeRawUnsafe(statement);
    }
  })().catch((err) => {
    // Reset so the next request retries instead of caching the failure.
    globalForBoot.codemindDbBooted = undefined;
    throw err;
  });
  return globalForBoot.codemindDbBooted;
}
