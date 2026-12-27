"use client";

import { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Cloud, Loader2 } from "lucide-react";
import { api } from "@/lib/client-api";
import { cn } from "@/lib/cn";

const CodeConstellation = dynamic(() => import("@/components/three/code-constellation"), { ssr: false });

function LoginInner() {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get("next") || "/";
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Already signed in? Go straight to the app.
    api<{ user: { id: string } | null }>("/api/auth/me")
      .then((d) => d.user && router.replace(next))
      .catch(() => {});
  }, [router, next]);

  async function submit() {
    if (busy || !email.trim() || !password) return;
    setBusy(true);
    setError(null);
    try {
      await api(mode === "login" ? "/api/auth/login" : "/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password, name: name.trim() || undefined }),
      });
      window.location.href = next;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <div className="canvas-bg relative grid min-h-dvh place-items-center overflow-hidden px-4">
      {/* 3D constellation behind the form; drag to orbit, pointer gives parallax. */}
      <div className="absolute inset-0">
        <CodeConstellation variant="login" className="pointer-events-auto h-full w-full opacity-80" />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(560px_420px_at_50%_45%,rgba(246,250,255,0.0),rgba(246,250,255,0.55)_70%,rgba(246,250,255,0.9))]" />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
        className="relative z-10 w-full max-w-sm"
      >
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-4 grid size-11 place-items-center rounded-[14px] bg-accent text-white shadow-[0_12px_30px_-10px_rgba(47,124,246,0.8)]">
            <Cloud size={20} strokeWidth={2.4} />
          </span>
          <h1 className="display text-[26px] font-semibold tracking-tight">
            {mode === "login" ? "Welcome back" : "Create your CodeMind account"}
          </h1>
          <p className="mt-1.5 text-[13px] text-ink-2">
            {mode === "login" ? "Sign in to your private workspaces." : "Your projects are private to your account."}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="card space-y-3 p-6"
        >
          {mode === "register" && (
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-medium text-ink-2">Name (optional)</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[13px] transition focus:border-accent focus:ring-4 focus:ring-accent/10"
              />
            </label>
          )}
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium text-ink-2">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[13px] placeholder:text-ink-2/40 transition focus:border-accent focus:ring-4 focus:ring-accent/10"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium text-ink-2">Password</span>
            <input
              type="password"
              required
              minLength={mode === "register" ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              placeholder={mode === "register" ? "At least 8 characters" : "••••••••"}
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[13px] placeholder:text-ink-2/40 transition focus:border-accent focus:ring-4 focus:ring-accent/10"
            />
          </label>

          {error && <p className="text-[12px] text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={busy || !email.trim() || !password}
            className="glass-button flex w-full items-center justify-center gap-2 px-4 py-2.5 text-[13px] font-semibold"
          >
            {busy && <Loader2 size={13} className="animate-spin" />}
            {mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <p className="mt-5 text-center text-[12.5px] text-ink-2">
          {mode === "login" ? "No account yet?" : "Already have an account?"}{" "}
          <button
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError(null);
            }}
            className={cn("font-medium text-accent-2 hover:underline")}
          >
            {mode === "login" ? "Create one" : "Sign in"}
          </button>
        </p>
      </motion.div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
