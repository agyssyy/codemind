"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { api, Project } from "@/lib/client-api";

export function NewProjectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName("");
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function create() {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { project } = await api<{ project: Project }>("/api/projects", {
        method: "POST",
        body: JSON.stringify({ name: name.trim() }),
      });
      onClose();
      router.push(`/workspace/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create project");
      setBusy(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 grid place-items-center bg-[#0b1526]/25 p-4 backdrop-blur-[6px]"
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 4 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="w-full max-w-md rounded-2xl border border-white/80 bg-white/90 p-6 shadow-[0_30px_80px_-20px_rgba(30,80,160,0.35)] backdrop-blur-xl"
            role="dialog"
            aria-modal="true"
            aria-label="New project"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="mono-label mb-1.5 text-accent-2">Workspace</p>
                <h2 className="text-[20px] font-semibold tracking-tight">New <span className="serif text-accent">project.</span></h2>
              </div>
              <button onClick={onClose} className="rounded-md p-1 text-ink-2 hover:bg-panel hover:text-ink" aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <label className="mb-1.5 block text-[12px] font-medium text-ink-2" htmlFor="project-name">
              Project name
            </label>
            <input
              id="project-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && create()}
              placeholder="my-awesome-app"
              className="mb-4 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[13px] placeholder:text-ink-2/40 transition focus:border-accent focus:ring-4 focus:ring-accent/10"
            />

            {error && <p className="mb-3 text-[12px] text-red-400">{error}</p>}

            <div className="flex justify-end gap-2">
              <button onClick={onClose} className="rounded-xl px-3.5 py-2 text-[13px] text-ink-2 hover:bg-bg-2 hover:text-ink">
                Cancel
              </button>
              <button
                onClick={create}
                disabled={!name.trim() || busy}
                className="ink-button px-4 py-2 text-[13px] font-semibold"
              >
                {busy ? "Creating…" : "Create project"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
