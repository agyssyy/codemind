import path from "path";

// The Node toolchain lives under tools/node in this deployment. Terminals,
// dev servers and command runners all get the same PATH so node, npm, tsc,
// opencode, python, tree and friends are available everywhere.
export function toolchainPath(): string {
  const nodeBin = path.join(process.cwd(), "tools", "node", "bin");
  const localBin = path.join(process.cwd(), "tools", "bin");
  const parts = [nodeBin, localBin, "/usr/local/bin", "/usr/bin", "/bin"];
  if (process.env.PATH) parts.push(process.env.PATH);
  return [...new Set(parts.join(":").split(":").filter(Boolean))].join(":");
}

export function toolchainEnv(extra: Record<string, string> = {}): Record<string, string> {
  return { PATH: toolchainPath(), ...extra };
}
