import path from "path";
import fs from "fs/promises";
import { dataDir } from "./server/runtime";

// On serverless hosts only the data dir (under /tmp) is writable.
const ROOT = process.env.CODEMIND_WORKSPACES_ROOT
  ? path.resolve(process.env.CODEMIND_WORKSPACES_ROOT)
  : path.join(dataDir(), ".workspaces");

const IGNORED = new Set(["node_modules", ".git", ".next", "dist", "build", ".cache", ".npm", ".home", ".local", ".config"]);

export class WorkspaceError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

// Every path coming from a client is validated: it must resolve inside the
// project's own workspace directory. No traversal out of it is possible.
export function workspaceDir(projectId: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(projectId)) throw new WorkspaceError("Invalid project id", 400);
  return path.join(ROOT, projectId);
}

export function resolveSafe(projectId: string, relPath: string): string {
  const base = workspaceDir(projectId);
  const clean = (relPath || ".").replace(/\\/g, "/").replace(/^\/+/, "");
  const abs = path.resolve(base, clean);
  if (abs !== base && !abs.startsWith(base + path.sep)) {
    throw new WorkspaceError("Path escapes the project workspace", 403);
  }
  return abs;
}

export function toRelative(projectId: string, abs: string): string {
  return path.relative(workspaceDir(projectId), abs).split(path.sep).join("/");
}

export async function ensureWorkspace(projectId: string): Promise<string> {
  const dir = workspaceDir(projectId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function removeWorkspace(projectId: string): Promise<void> {
  const dir = workspaceDir(projectId);
  await fs.rm(dir, { recursive: true, force: true });
}

export interface FileEntry {
  name: string;
  path: string;
  type: "file" | "directory";
  size?: number;
  children?: FileEntry[];
}

export async function listTree(projectId: string, rel = "."): Promise<FileEntry[]> {
  const abs = resolveSafe(projectId, rel);
  const entries = await fs.readdir(abs, { withFileTypes: true });
  const out: FileEntry[] = [];
  for (const entry of entries) {
    if (IGNORED.has(entry.name)) continue;
    const childRel = path.posix.join(rel, entry.name).replace(/^\.\//, "");
    if (entry.isDirectory()) {
      out.push({
        name: entry.name,
        path: childRel,
        type: "directory",
        children: await listTree(projectId, childRel),
      });
    } else if (entry.isFile()) {
      const stat = await fs.stat(path.join(abs, entry.name));
      out.push({ name: entry.name, path: childRel, type: "file", size: stat.size });
    }
  }
  return out.sort((a, b) =>
    a.type === b.type ? a.name.localeCompare(b.name) : a.type === "directory" ? -1 : 1,
  );
}

const MAX_FILE = 2 * 1024 * 1024;

export async function readFileSafe(projectId: string, rel: string): Promise<string> {
  const abs = resolveSafe(projectId, rel);
  const stat = await fs.stat(abs);
  if (!stat.isFile()) throw new WorkspaceError("Not a file", 400);
  if (stat.size > MAX_FILE) throw new WorkspaceError("File too large to edit (>2MB)", 413);
  return fs.readFile(abs, "utf8");
}

export async function writeFileSafe(projectId: string, rel: string, content: string): Promise<void> {
  const abs = resolveSafe(projectId, rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, content, "utf8");
}

export async function mkdirSafe(projectId: string, rel: string): Promise<void> {
  const abs = resolveSafe(projectId, rel);
  await fs.mkdir(abs, { recursive: true });
}

export async function renameSafe(projectId: string, from: string, to: string): Promise<void> {
  const src = resolveSafe(projectId, from);
  const dst = resolveSafe(projectId, to);
  await fs.mkdir(path.dirname(dst), { recursive: true });
  await fs.rename(src, dst);
}

export async function deleteSafe(projectId: string, rel: string): Promise<void> {
  if (!rel || rel === "." || rel === "/") throw new WorkspaceError("Refusing to delete workspace root", 400);
  const abs = resolveSafe(projectId, rel);
  await fs.rm(abs, { recursive: true, force: true });
}

export async function pathExists(projectId: string, rel: string): Promise<boolean> {
  try {
    await fs.access(resolveSafe(projectId, rel));
    return true;
  } catch {
    return false;
  }
}
