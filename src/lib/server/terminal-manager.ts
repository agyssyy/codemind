import { spawn as spawnPty, type IPty } from "node-pty";
import { EventEmitter } from "events";
import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import { workspaceDir } from "../workspace";
import { toolchainPath } from "./toolchain";

export type TerminalCli = "bash" | "opencode" | "claude" | "codex";

export interface TerminalSession {
  id: string;
  projectId: string;
  cli: TerminalCli;
  shell: IPty;
  cwd: string;
  buffer: string;
  cols: number;
  rows: number;
  createdAt: number;
}

const MAX_BUFFER = 200_000;
const MIN_COLS = 20;
const MAX_COLS = 500;
const MIN_ROWS = 5;
const MAX_ROWS = 200;

export function clampSize(cols: unknown, rows: unknown): { cols: number; rows: number } {
  const c = Number(cols);
  const r = Number(rows);
  return {
    cols: Number.isFinite(c) ? Math.min(Math.max(Math.floor(c), MIN_COLS), MAX_COLS) : 80,
    rows: Number.isFinite(r) ? Math.min(Math.max(Math.floor(r), MIN_ROWS), MAX_ROWS) : 24,
  };
}

// Coding CLIs started in the terminal need a provider. If the HAROUTER key is
// configured, point opencode at HAROUTER (the provider) through env vars, so it
// can answer without extra setup. Keys are read from the environment only.
function ensureAgentConfig(home: string, env: Record<string, string>) {
  const base = env.HAROUTER_BASE_URL;
  const model = env.HAROUTER_MODEL;
  if (!base || !model) return;
  const dir = path.join(home, ".config", "opencode");
  mkdirSync(dir, { recursive: true });
  const config = {
    $schema: "https://opencode.ai/config.json",
    provider: {
      harouter: {
        npm: "@ai-sdk/openai-compatible",
        name: "HAROUTER",
        options: { baseURL: base, apiKey: "{env:HAROUTER_API_KEY}" },
        models: { [model]: { name: model } },
      },
    },
    model: `harouter/${model}`,
  };
  writeFileSync(path.join(dir, "opencode.json"), JSON.stringify(config, null, 2));
}

// A terminal session is a real interactive shell running in the project
// workspace under a true pseudo-terminal (node-pty), so TUI apps like opencode
// get a real terminal size and behave exactly as on a desktop.
class TerminalManager extends EventEmitter {
  private sessions = new Map<string, TerminalSession>();
  private counter = 0;

  create(
    projectId: string,
    command = "exec /bin/bash -i",
    cli: TerminalCli = "bash",
    size: { cols: number; rows: number } = { cols: 80, rows: 24 },
    extraEnv: Record<string, string> = {},
  ): TerminalSession {
    const id = `term_${Date.now()}_${++this.counter}`;
    const cwd = workspaceDir(projectId);
    // HOME must not be the project itself: TUIs (opencode, claude, codex)
    // refuse to run in a home directory. Keep config and caches in .home.
    const home = path.join(cwd, ".home");
    mkdirSync(home, { recursive: true });
    ensureAgentConfig(home, extraEnv);
    const shell = spawnPty("/bin/bash", ["-lc", command], {
      name: "xterm-256color",
      cols: size.cols,
      rows: size.rows,
      cwd,
      env: {
        PATH: toolchainPath(),
        HOME: home,
        XDG_CONFIG_HOME: path.join(home, ".config"),
        XDG_DATA_HOME: path.join(home, ".local", "share"),
        XDG_CACHE_HOME: path.join(home, ".cache"),
        LANG: "C.UTF-8",
        TERM: "xterm-256color",
        COLORTERM: "truecolor",
        PS1: "\\[\\033[38;5;111m\\]codemind\\[\\033[0m\\]:\\[\\033[38;5;114m\\]\\w\\[\\033[0m\\]$ ",
        ...extraEnv,
      } as Record<string, string>,
    });
    const session: TerminalSession = {
      id,
      projectId,
      cli,
      shell,
      cwd,
      buffer: "",
      cols: size.cols,
      rows: size.rows,
      createdAt: Date.now(),
    };
    this.sessions.set(id, session);

    shell.onData((text) => {
      session.buffer = (session.buffer + text).slice(-MAX_BUFFER);
      this.emit("data", id, text);
    });
    shell.onExit(() => {
      this.emit("exit", id);
      this.sessions.delete(id);
    });
    return session;
  }

  get(id: string): TerminalSession | undefined {
    return this.sessions.get(id);
  }

  list(projectId?: string): { id: string; projectId: string; cli: TerminalCli; createdAt: number }[] {
    return [...this.sessions.values()]
      .filter((s) => !projectId || s.projectId === projectId)
      .map(({ id, projectId, cli, createdAt }) => ({ id, projectId, cli, createdAt }));
  }

  write(id: string, data: string): boolean {
    const s = this.sessions.get(id);
    if (!s) return false;
    s.shell.write(data);
    return true;
  }

  resize(id: string, cols: unknown, rows: unknown): boolean {
    const s = this.sessions.get(id);
    if (!s) return false;
    const size = clampSize(cols, rows);
    s.cols = size.cols;
    s.rows = size.rows;
    try {
      s.shell.resize(size.cols, size.rows);
    } catch {
      return false;
    }
    return true;
  }

  kill(id: string): boolean {
    const s = this.sessions.get(id);
    if (!s) return false;
    try {
      s.shell.kill();
    } catch {}
    this.sessions.delete(id);
    return true;
  }

  onData(cb: (id: string, data: string) => void): () => void {
    this.on("data", cb);
    return () => this.off("data", cb);
  }

  onExit(cb: (id: string) => void): () => void {
    this.on("exit", cb);
    return () => this.off("exit", cb);
  }
}

const globalForTerm = globalThis as unknown as { codemindTerm?: TerminalManager };
export const terminalManager = globalForTerm.codemindTerm ?? new TerminalManager();
if (process.env.NODE_ENV !== "production") globalForTerm.codemindTerm = terminalManager;
