import {
  FileCode2,
  FileJson,
  FileText,
  FileType,
  Folder,
  FolderOpen,
  Braces,
  Hash,
  Component,
} from "lucide-react";

export function fileIcon(name: string, size = 14) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const props = { size, className: "shrink-0" };
  switch (ext) {
    case "ts":
    case "tsx":
    case "js":
    case "jsx":
    case "mjs":
    case "cjs":
      return <FileCode2 {...props} className="shrink-0 text-accent" />;
    case "json":
      return <FileJson {...props} className="shrink-0 text-yellow-300" />;
    case "md":
    case "txt":
      return <FileText {...props} className="shrink-0 text-ink-2" />;
    case "css":
    case "scss":
      return <Hash {...props} className="shrink-0 text-pink-300" />;
    case "html":
      return <FileType {...props} className="shrink-0 text-orange-300" />;
    case "vue":
      return <Component {...props} className="shrink-0 text-emerald-300" />;
    case "prisma":
      return <Braces {...props} className="shrink-0 text-indigo-300" />;
    default:
      return <FileText {...props} className="shrink-0 text-ink-2" />;
  }
}

export function folderIcon(open: boolean, size = 14) {
  const Icon = open ? FolderOpen : Folder;
  return <Icon size={size} className="shrink-0 text-accent/80" />;
}

export function languageOf(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    json: "json",
    md: "markdown",
    css: "css",
    scss: "scss",
    html: "html",
    vue: "html",
    prisma: "graphql",
    py: "python",
    sh: "shell",
    yml: "yaml",
    yaml: "yaml",
    sql: "sql",
  };
  return map[ext] ?? "plaintext";
}
