"use client";

import { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Cloud, Loader2 } from "lucide-react";
import { api } from "@/lib/client-api";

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
    <div className="grid min-h-dvh bg-bg md:grid-cols-[1.05fr_0.95fr]">
      {/* ── Brand side: dark instrument panel with the live 3D scene ──────── */}
      <aside className="panel-night relative hidden overflow-hidden rounded-none border-0 md:flex md:flex-col">
        <div className="relative z-10 flex items-center justify-between px-8 pt-7">
          <span className="flex items-center gap-2.5">
            <span className="grid size-7 place-items-center rounded-[8px] bg-accent text-white shadow-[0_8px_24px_-6px_rgba(31,107,255,0.9)]">
              <Cloud size={15} strokeWidth={2.4} />
            </span>
            <span className="display text-[16px] font-semibold tracking-tight text-white">CodeMind</span>
          </span>
          <span className="mono-label text-night-ink-2">studio · v1.0</span>
        </div>

        {/* Scene */}
        <div className="pointer-events-none absolute inset-0">
          <div className="pointer-events-auto absolute inset-0 [filter:invert(1)_hue-rotate(180deg)_saturate(1.25)_brightness(1.05)]">
            <CodeConstellation variant="login" className="h-full w-full cursor-grab touch-none active:cursor-grabbing" />
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-night via-night/80 to-transparent" />

        <div className="relative z-10 mt-auto px-8 pb-9">
          <p className="mono-label mb-5 text-night-ink-2">drag the constellation · it answers</p>
          <h1 className="max-w-md text-[44px] font-semibold leading-[1.0] tracking-[-0.03em] text-white">
            Your workspace,
            <br />
            <span className="serif text-[#8fb8ff]">in orbit.</span>
          </h1>
          <p className="mt-4 max-w-sm text-[13.5px] leading-relaxed text-night-ink-2">
            A real editor, a real terminal and a live preview - private to your account, on a machine you control.
          </p>
          <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2">
            {["Monaco editor", "PTY terminal", "Live preview", "HAROUTER"].map((t) => (
              <li key={t} className="mono-label flex items-center gap-2 text-night-ink-2">
                <span className="size-1.5 rounded-full bg-accent" /> {t}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* ── Form side ─────────────────────────────────────────────────────── */}
      <main className="flex flex-col justify-center bg-bg px-5 py-12 sm:px-10">
        <div className="mx-auto w-full max-w-[360px]">
          {/* Mobile logo (brand side is hidden) */}
          <div className="mb-9 flex items-center gap-2.5 md:hidden">
            <span className="grid size-7 place-items-center rounded-[8px] bg-accent text-white">
              <Cloud size={15} strokeWidth={2.4} />
            </span>
            <span className="display text-[16px] font-semibold tracking-tight">CodeMind</span>
          </div>

          <p className="mono-label mb-3 text-accent-2">{mode === "login" ? "Session" : "New account"}</p>
          <h2 className="text-[30px] font-semibold leading-tight tracking-tight">
            {mode === "login" ? (
              <>
                Welcome <span className="serif text-accent">back.</span>
              </>
            ) : (
              <>
                Claim your <span className="serif text-accent">workspace.</span>
              </>
            )}
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
            {mode === "login"
              ? "Sign in to your private projects."
              : "Your projects are only visible to this account."}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="mt-8 space-y-4"
          >
            {mode === "register" && (
              <label className="block">
                <span className="mono-label mb-1.5 block text-ink-2">Name (optional)</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[13.5px] transition focus:border-accent focus:ring-4 focus:ring-accent/10"
                />
              </label>
            )}
            <label className="block">
              <span className="mono-label mb-1.5 block text-ink-2">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@example.com"
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[13.5px] placeholder:text-ink-2/40 transition focus:border-accent focus:ring-4 focus:ring-accent/10"
              />
            </label>
            <label className="block">
              <span className="mono-label mb-1.5 block text-ink-2">Password</span>
              <input
                type="password"
                required
                minLength={mode === "register" ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder={mode === "register" ? "At least 8 characters" : "••••••••"}
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[13.5px] placeholder:text-ink-2/40 transition focus:border-accent focus:ring-4 focus:ring-accent/10"
              />
            </label>

            {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={busy || !email.trim() || !password}
              className="ink-button flex w-full items-center justify-center gap-2 px-4 py-3 text-[13.5px] font-semibold"
            >
              {busy && <Loader2 size={13} className="animate-spin" />}
              {mode === "login" ? "Sign in" : "Create account"}
              <span className="ml-1 font-mono text-[11px] opacity-60">↵</span>
            </button>
          </form>

          <p className="mt-7 text-[12.5px] text-ink-2">
            {mode === "login" ? "No account yet?" : "Already have an account?"}{" "}
            <button
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError(null);
              }}
              className="font-medium text-accent-2 hover:underline"
            >
              {mode === "login" ? "Create one" : "Sign in"}
            </button>
          </p>

          <p className="mono-label mt-12 text-ink-2/70">node server.mjs · local runtime</p>
        </div>
      </main>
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
