import fs from "fs";
import os from "os";
import path from "path";

// Vercel (and other serverless hosts) only allow writes under /tmp, and the
// filesystem is wiped between cold starts. Everything mutable (workspaces,
// SQLite database) goes to one data dir that is writable everywhere.
// A local run with a Vercel env file must not be mistaken for serverless:
// CODEMIND_LOCAL=1 forces local behaviour.
export function isServerless(): boolean {
  if (process.env.CODEMIND_LOCAL === "1") return false;
  return process.env.VERCEL === "1" || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
}

export function dataDir(): string {
  if (process.env.CODEMIND_DATA_DIR) return process.env.CODEMIND_DATA_DIR;
  if (isServerless()) return path.join(os.tmpdir(), "codemind");
  return process.cwd();
}

export function ensureDataDir(): string {
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
