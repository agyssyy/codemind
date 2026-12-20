export async function api<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export interface Project {
  id: string;
  name: string;
  template: string;
  settings: string;
  createdAt: string;
  updatedAt: string;
}

export interface FileEntry {
  name: string;
  path: string;
  type: "file" | "directory";
  size?: number;
  children?: FileEntry[];
}

export interface DevServerInfo {
  projectId: string;
  procId: string;
  port: number;
  url: string;
  command: string;
  status: "starting" | "running" | "stopped" | "error";
  startedAt: number;
  error?: string;
}

export function projectSettings(project: Project): { devCommand?: string } {
  try {
    return JSON.parse(project.settings || "{}");
  } catch {
    return {};
  }
}
