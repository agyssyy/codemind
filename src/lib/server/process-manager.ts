import { spawn, ChildProcess } from "child_process";
import { EventEmitter } from "events";
import { workspaceDir } from "../workspace";
import { toolchainPath } from "./toolchain";

export interface ManagedProcess {
  id: string;
  projectId: string;
  command: string;
  child: ChildProcess;
  startedAt: number;
  output: string;
}

interface ProcessManagerEvents {
  output: (procId: string, chunk: string) => void;
  exit: (procId: string, code: number | null) => void;
}

class ProcessManager extends EventEmitter {
  private processes = new Map<string, ManagedProcess>();
  private counter = 0;

  start(projectId: string, command: string, env: Record<string, string> = {}): ManagedProcess {
    const id = `proc_${Date.now()}_${++this.counter}`;
    const cwd = workspaceDir(projectId);

    // The command runs in the project's own workspace directory only, with a
    // minimal inherited environment. It never runs on the app server's cwd.
    const child = spawn("/bin/bash", ["-lc", command], {
      cwd,
      env: {
        PATH: toolchainPath(),
        HOME: cwd,
        LANG: "C.UTF-8",
        TERM: "xterm-256color",
        FORCE_COLOR: "1",
        CI: "0",
        ...env,
      } as unknown as NodeJS.ProcessEnv,
      stdio: "pipe",
      detached: false,
    });

    const proc: ManagedProcess = { id, projectId, command, child, startedAt: Date.now(), output: "" };
    this.processes.set(id, proc);

    const push = (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      proc.output = (proc.output + text).slice(-200_000);
      this.emit("output", id, text);
    };
    child.stdout?.on("data", push);
    child.stderr?.on("data", push);
    child.on("exit", (code) => {
      this.emit("exit", id, code);
      this.processes.delete(id);
    });

    return proc;
  }

  get(id: string): ManagedProcess | undefined {
    return this.processes.get(id);
  }

  list(projectId?: string): Omit<ManagedProcess, "child" | "output">[] {
    return [...this.processes.values()]
      .filter((p) => !projectId || p.projectId === projectId)
      .map(({ child, output, ...rest }) => rest);
  }

  kill(id: string): boolean {
    const proc = this.processes.get(id);
    if (!proc) return false;
    proc.child.kill("SIGTERM");
    setTimeout(() => {
      if (!proc.child.killed) proc.child.kill("SIGKILL");
    }, 3000).unref();
    return true;
  }

  killProject(projectId: string): void {
    for (const proc of this.list(projectId)) this.kill(proc.id);
  }

  onOutput(cb: ProcessManagerEvents["output"]): () => void {
    this.on("output", cb);
    return () => this.off("output", cb);
  }

  onExit(cb: ProcessManagerEvents["exit"]): () => void {
    this.on("exit", cb);
    return () => this.off("exit", cb);
  }
}

const globalForProc = globalThis as unknown as { codemindProc?: ProcessManager };
export const processManager = globalForProc.codemindProc ?? new ProcessManager();
if (process.env.NODE_ENV !== "production") globalForProc.codemindProc = processManager;
