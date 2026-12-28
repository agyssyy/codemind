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

// One icon family, one size, one stroke, one color. The shape says the kind of
// file; color is left to the active state so the tree stays quiet.
export function fileIcon(name: string, size = 16) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const props = { size, strokeWidth: 1.5, className: "shrink-0 text-ink-3" };
  switch (ext) {
    case "ts":
    case "tsx":
    case "js":
    case "jsx":
    case "mjs":
    case "cjs":
      return <FileCode2 {...props} />;
    case "json":
      return <FileJson {...props} />;
    case "css":
    case "scss":
      return <Hash {...props} />;
    case "html":
      return <FileType {...props} />;
    case "vue":
      return <Component {...props} />;
    case "prisma":
      return <Braces {...props} />;
    default:
      return <FileText {...props} />;
  }
}

export function folderIcon(open: boolean, size = 16) {
  const Icon = open ? FolderOpen : Folder;
  return <Icon size={size} strokeWidth={1.5} className="shrink-0 text-ink-3" />;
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
