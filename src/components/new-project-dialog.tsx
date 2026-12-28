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
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 grid place-items-center bg-[#0b0d14]/40 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[420px] rounded-[14px] border border-line bg-panel p-6 shadow-[0_24px_60px_-24px_rgba(7,8,13,0.45)]"
            role="dialog"
            aria-modal="true"
            aria-label="New project"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[20px] font-medium tracking-[-0.01em] text-ink">New project</h2>
                <p className="mt-1 text-[13px] leading-[1.5] text-ink-3">Starts as an empty folder with its own shell and preview.</p>
              </div>
              <button onClick={onClose} className="btn btn-quiet h-8 w-8 rounded-[8px] px-0" aria-label="Close">
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            <label className="mb-1.5 block text-[13px] text-ink-2" htmlFor="project-name">
              Name
            </label>
            <input
              id="project-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && create()}
              placeholder="portfolio-site"
              className="field mb-4"
            />

            {error && <p className="mb-3 text-[13px] text-bad">{error}</p>}

            <div className="flex justify-end gap-2">
              <button onClick={onClose} className="btn btn-quiet">
                Cancel
              </button>
              <button onClick={create} disabled={!name.trim() || busy} className="btn btn-primary">
                {busy ? "Creating…" : "Create project"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
