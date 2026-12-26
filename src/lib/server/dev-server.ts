import { processManager } from "./process-manager";
import { findFreePort, isPortOpen } from "./ports";
import { workspaceDir } from "../workspace";

export interface DevServer {
  projectId: string;
  procId: string;
  port: number;
  url: string;
  command: string;
  status: "starting" | "running" | "stopped" | "error";
  startedAt: number;
  error?: string;
}

class DevServerRegistry {
  private servers = new Map<string, DevServer>();

  async start(projectId: string, command: string): Promise<DevServer> {
    this.stop(projectId);
    const port = await findFreePort(3001, 3999, "0.0.0.0");
    const expanded = command.replaceAll("$PORT", String(port)).replaceAll("${PORT}", String(port));
    const proc = processManager.start(projectId, expanded, {
      PORT: String(port),
      HOST: "0.0.0.0",
      BROWSER: "none",
      NEXT_TELEMETRY_DISABLED: "1",
    });
    const server: DevServer = {
      projectId,
      procId: proc.id,
      port,
      url: `http://localhost:${port}`,
      command: expanded,
      status: "starting",
      startedAt: Date.now(),
    };
    this.servers.set(projectId, server);
    wsRegistry().set(projectId, port);

    const offOutput = processManager.onOutput((id, chunk) => {
      if (id !== proc.id) return;
      if (/ready|listening|Local:|running at|started server|serving http/i.test(chunk)) {
        void this.confirmRunning(server);
      }
      if (/error|EADDRINUSE|failed/i.test(chunk) && server.status === "starting") server.error = chunk.slice(0, 400);
    });
    const offExit = processManager.onExit((id, code) => {
      if (id !== proc.id) return;
      offOutput();
      offExit();
      const current = this.servers.get(projectId);
      if (current?.procId === proc.id) {
        current.status = code === 0 ? "stopped" : "error";
        if (code !== 0 && !current.error) current.error = `Process exited with code ${code}`;
      }
    });
    // Probe the port for a while: many servers print nothing useful, so the
    // real signal is "is something listening on the assigned port".
    let probes = 0;
    const probe = setInterval(async () => {
      if (this.servers.get(projectId)?.procId !== proc.id) {
        clearInterval(probe);
        return;
      }
      if (await isPortOpen(port)) {
        clearInterval(probe);
        await this.confirmRunning(server);
      } else if (++probes > 40) {
        clearInterval(probe);
      }
    }, 500);
    return server;
  }

  // Only report "running" once the port actually accepts connections.
  private async confirmRunning(server: DevServer) {
    for (let i = 0; i < 20; i++) {
      if (await isPortOpen(server.port)) {
        if (server.status === "starting") server.status = "running";
        return;
      }
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  get(projectId: string): DevServer | undefined {
    const server = this.servers.get(projectId);
    if (!server) return undefined;
    if (!processManager.get(server.procId) && server.status === "running") server.status = "stopped";
    return server;
  }

  stop(projectId: string): boolean {
    const server = this.servers.get(projectId);
    if (!server) return false;
    processManager.kill(server.procId);
    server.status = "stopped";
    this.servers.delete(projectId);
    wsRegistry().delete(projectId);
    return true;
  }
}

const globalForDev = globalThis as unknown as { codemindDev?: DevServerRegistry };
export const devServerRegistry = globalForDev.codemindDev ?? new DevServerRegistry();
if (process.env.NODE_ENV !== "production") globalForDev.codemindDev = devServerRegistry;

// Shared with server.mjs, which proxies websocket upgrades (HMR) to the dev server.
function wsRegistry(): Map<string, number> {
  const g = globalThis as unknown as { __codemindWsRegistry?: Map<string, number> };
  return (g.__codemindWsRegistry ||= new Map());
}

export function workspaceCwd(projectId: string): string {
  return workspaceDir(projectId);
}
