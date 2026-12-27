#!/usr/bin/env node
// CodeMind terminal toolchain bootstrap (~800 MB).
// Installs a self-contained toolchain into ./tools so every terminal and
// process has: node, npm, npx, tsc, opencode, plus python3/pip, tree and git.
// Idempotent: safe to run at every server start; it only installs what is
// missing.

import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync, chmodSync, copyFileSync } from "node:fs";
import { get as httpsGet } from "node:https";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TOOLS = process.env.CODEMIND_TOOLS_DIR ? path.resolve(process.env.CODEMIND_TOOLS_DIR) : path.join(ROOT, "tools");
const NODE_DIR = path.join(TOOLS, "node");
const NODE_BIN = path.join(NODE_DIR, "bin");
const MARKER = path.join(TOOLS, ".toolchain.json");
const NODE_MAJOR = 22; // LTS "Jod"

const NPM_PACKAGES = ["typescript", "@opencode/cli"];
const SYSTEM_PACKAGES = [
  { cmd: "python3", check: ["--version"], apt: ["python3", "python3-pip"] },
  { cmd: "tree", check: ["--version"], apt: ["tree"] },
  { cmd: "git", check: ["--version"], apt: ["git"] },
];

const log = (msg) => console.log(`[tools] ${msg}`);

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { stdio: "inherit", ...opts });
}

function toolEnv() {
  const parts = [NODE_BIN, path.join(TOOLS, "bin"), "/usr/local/bin", "/usr/bin", "/bin", process.env.PATH || ""];
  return { ...process.env, PATH: [...new Set(parts.join(":").split(":").filter(Boolean))].join(":") };
}

function capture(cmd, args, env = toolEnv()) {
  const r = spawnSync(cmd, args, { env, encoding: "utf8" });
  return r.status === 0 ? (r.stdout || r.stderr || "").trim() : null;
}

function has(cmd) {
  return Boolean(capture("bash", ["-lc", `command -v ${cmd}`]));
}

function get(url) {
  return new Promise((resolve, reject) => {
    httpsGet(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return get(res.headers.location).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      }
      resolve(res);
    }).on("error", reject);
  });
}

async function download(url) {
  const res = await get(url);
  return new Promise((resolve, reject) => {
    const chunks = [];
    res.on("data", (c) => chunks.push(c));
    res.on("end", () => resolve(Buffer.concat(chunks)));
    res.on("error", reject);
  });
}

function platformTag() {
  const arch = { x64: "x64", arm64: "arm64" }[os.arch()];
  if (!arch || os.platform() !== "linux") {
    throw new Error(`Unsupported platform ${os.platform()}/${os.arch()} for the bundled toolchain`);
  }
  return `linux-${arch}`;
}

async function resolveNodeVersion() {
  const raw = await download("https://nodejs.org/dist/index.json");
  const list = JSON.parse(raw.toString("utf8"));
  const match = list.find((v) => v.version.startsWith(`v${NODE_MAJOR}.`));
  if (!match) throw new Error(`No Node ${NODE_MAJOR}.x release found`);
  return match.version;
}

function installedNodeMajor() {
  const node = path.join(NODE_BIN, "node");
  if (!existsSync(node)) return null;
  const v = capture(node, ["-v"]);
  const m = v?.match(/^v(\d+)\./);
  return m ? { major: Number(m[1]), version: v } : null;
}

async function ensureNode() {
  const current = installedNodeMajor();
  if (current && current.major === NODE_MAJOR) {
    log(`node ${current.version} already installed`);
    return current.version;
  }
  const version = await resolveNodeVersion();
  const tag = platformTag();
  const file = `node-${version}-${tag}.tar.xz`;
  const base = `https://nodejs.org/dist/${version}`;
  log(`downloading ${file}`);
  const [tarball, sums] = await Promise.all([download(`${base}/${file}`), download(`${base}/SHASUMS256.txt`)]);
  const expected = sums.toString("utf8").split("\n").find((l) => l.trim().endsWith(file))?.split(/\s+/)[0];
  const actual = createHash("sha256").update(tarball).digest("hex");
  if (!expected || actual !== expected) {
    throw new Error(`Checksum mismatch for ${file}`);
  }
  log("checksum ok, extracting");
  mkdirSync(TOOLS, { recursive: true });
  const tmp = path.join(TOOLS, `.node-${version}.tar.xz`);
  writeFileSync(tmp, tarball);
  const unpack = path.join(TOOLS, `.node-unpack-${process.pid}`);
  rmSync(unpack, { recursive: true, force: true });
  mkdirSync(unpack, { recursive: true });
  execFileSync("tar", ["-xJf", tmp, "-C", unpack], { stdio: "inherit" });
  rmSync(tmp, { force: true });
  const extracted = path.join(unpack, `node-${version}-${tag}`);
  rmSync(NODE_DIR, { recursive: true, force: true });
  renameSync(extracted, NODE_DIR);
  rmSync(unpack, { recursive: true, force: true });
  chmodSync(path.join(NODE_BIN, "node"), 0o755);
  log(`node ${version} installed`);
  return version;
}

function ensureNpmPackages() {
  const npm = path.join(NODE_BIN, "npm");
  if (!existsSync(npm)) throw new Error("npm is missing from the Node installation");
  const env = toolEnv();
  for (const pkg of NPM_PACKAGES) {
    const name = pkg.split("/").pop();
    // opencode's bin is `opencode`, typescript's is `tsc`.
    const bin = pkg === "@opencode/cli" ? "opencode" : name === "typescript" ? "tsc" : name;
    if (existsSync(path.join(NODE_BIN, bin))) {
      log(`${pkg} already installed`);
      continue;
    }
    log(`installing ${pkg} (npm -g)`);
    const r = run(npm, ["install", "-g", "--prefix", NODE_DIR, pkg, "--no-audit", "--no-fund"], { env });
    if (r.status !== 0) log(`warning: ${pkg} install exited with ${r.status}`);
    else log(`${pkg} installed`);
  }
}

function ensureSystemPackages() {
  const missing = SYSTEM_PACKAGES.filter((p) => !has(p.cmd));
  if (missing.length === 0) {
    log("system tools present (python3, tree, git)");
  } else {
    const names = missing.map((p) => p.cmd).join(", ");
    log(`missing system tools: ${names}`);
    if (has("apt-get") && process.getuid?.() === 0) {
      log("installing them with apt-get");
      run("apt-get", ["update", "-qq"], { env: toolEnv() });
      const aptNames = missing.flatMap((p) => p.apt);
      const r = run("apt-get", ["install", "-y", "-qq", ...aptNames], { env: toolEnv() });
      if (r.status !== 0) log("warning: apt-get install failed (continuing)");
    } else {
      log("apt-get not available - skipping system tools");
    }
  }
  // pip is what python package installs need.
  if (capture("python3", ["-m", "pip", "--version"]) == null) {
    log("pip missing, trying apt-get install python3-pip");
    if (has("apt-get") && process.getuid?.() === 0) run("apt-get", ["install", "-y", "-qq", "python3-pip"], { env: toolEnv() });
  }
}

function ensureToolsCli() {
  const src = path.join(ROOT, "scripts", "tools.sh");
  const dst = path.join(TOOLS, "bin", "tools");
  if (!existsSync(src)) return;
  mkdirSync(path.dirname(dst), { recursive: true });
  copyFileSync(src, dst);
  chmodSync(dst, 0o755);
}

function reportStatus() {
  const env = toolEnv();
  const row = (name, cmd, args) => `${name.padEnd(9)} ${capture(cmd, args, env) ?? "missing"}`;
  const lines = [
    row("node", "node", ["-v"]),
    row("npm", "npm", ["-v"]),
    row("tsc", "tsc", ["-v"]),
    row("opencode", "opencode", ["--version"]),
    row("python", "python3", ["--version"]),
    row("pip", "python3", ["-m", "pip", "--version"]),
    row("tree", "tree", ["--version"]),
    row("git", "git", ["--version"]),
  ];
  process.stdout.write(lines.join("\n") + "\n");
}

async function main() {
  if (process.argv.includes("--status")) {
    reportStatus();
    return;
  }
  mkdirSync(TOOLS, { recursive: true });
  ensureToolsCli();
  const nodeVersion = await ensureNode();
  ensureNpmPackages();
  ensureSystemPackages();
  const env = toolEnv();
  const versions = {
    node: nodeVersion,
    npm: capture("npm", ["-v"], env),
    tsc: capture("tsc", ["-v"], env),
    opencode: capture("opencode", ["--version"], env),
    python: capture("python3", ["--version"], env),
    tree: capture("tree", ["--version"], env)?.split("\n")[0] ?? null,
    git: capture("git", ["--version"], env),
  };
  writeFileSync(MARKER, JSON.stringify({ installedAt: new Date().toISOString(), tools: versions }, null, 2));
  log("toolchain ready");
  for (const [k, v] of Object.entries(versions)) log(`  ${k.padEnd(9)} ${v ?? "missing"}`);
}

main().catch((err) => {
  console.error(`[tools] bootstrap failed: ${err.message}`);
  process.exit(1);
});
