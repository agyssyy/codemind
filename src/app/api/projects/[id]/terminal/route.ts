import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import { requireUser } from "@/lib/api";
import { terminalManager, clampSize, type TerminalCli } from "@/lib/server/terminal-manager";
import { ensureWorkspace } from "@/lib/workspace";
import { jsonError } from "@/lib/api";
import { isServerless } from "@/lib/server/runtime";

const CLI_COMMANDS: Record<TerminalCli, string> = {
  bash: "exec /bin/bash -i",
  // --standalone runs a private per-workspace server instead of the shared
  // background service (which binds a fixed port and fails when a second
  // workspace, or a leftover service, already owns it).
  opencode:
    "command -v opencode >/dev/null 2>&1 || npm install -g @opencode/cli; exec opencode --standalone",
  claude:
    "command -v claude >/dev/null 2>&1 || npm install -g @anthropic-ai/claude-code; exec claude",
  codex: "command -v codex >/dev/null 2>&1 || npm install -g @openai/codex; exec codex",
};

function parseCli(value: unknown): TerminalCli {
  return value === "opencode" || value === "claude" || value === "codex" ? value : "bash";
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id } });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    return NextResponse.json({ sessions: terminalManager.list(id) });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (isServerless()) {
      return NextResponse.json(
        { error: "The interactive terminal needs the always-on CodeMind server - serverless hosting cannot keep a shell alive." },
        { status: 501 },
      );
    }
    const { id } = await params;
    const user = await requireUser();
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id } });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    const body = await req.json().catch(() => ({}));
    const cli = parseCli(body.cli);
    await ensureWorkspace(id);
    const size = clampSize(body.cols, body.rows);

    // If HAROUTER is configured, expose it to the CLI through the environment
    // (never on the command line), so opencode etc. can answer immediately.
    const harouter = await prisma.aiProvider.findFirst({
      where: { userId: user.id, provider: "harouter" },
      orderBy: { updatedAt: "desc" },
    });
    const extraEnv: Record<string, string> = {};
    if (harouter) {
      extraEnv.HAROUTER_API_KEY = decryptSecret(harouter.apiKey);
      extraEnv.HAROUTER_BASE_URL = harouter.baseUrl || "https://api.harouter.my.id/v1";
      extraEnv.HAROUTER_MODEL = harouter.model || "deepseek-v4.1-flash-1214";
    }

    const session = terminalManager.create(id, CLI_COMMANDS[cli], cli, size, extraEnv);
    return NextResponse.json(
      { session: { id: session.id, projectId: session.projectId, cli, cols: size.cols, rows: size.rows } },
      { status: 201 },
    );
  } catch (err) {
    return jsonError(err);
  }
}
