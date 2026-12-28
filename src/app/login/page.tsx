"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Cloud, Loader2 } from "lucide-react";
import { api } from "@/lib/client-api";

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
    <div className="grid min-h-dvh bg-bg md:grid-cols-[0.92fr_1.08fr]">
      {/* Left: the product, on the night ramp */}
      <aside className="night relative hidden flex-col justify-between overflow-hidden border-r border-night-line p-10 md:flex">
        <div className="flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded-[6px] bg-night-ink text-night-deep">
            <Cloud size={14} strokeWidth={2} />
          </span>
          <span className="text-[16px] font-semibold tracking-[-0.01em] text-night-ink">CodeMind</span>
        </div>

        <div className="max-w-[26rem]">
          <h1 className="text-[40px] font-medium leading-[1.05] tracking-[-0.03em] text-night-ink">
            Your folder, your shell, your preview
          </h1>
          <p className="mt-4 text-[16px] leading-[1.6] text-night-ink-2">
            Sign in to projects that only your account can open. Every project is a real directory on the machine
            running CodeMind.
          </p>
          <ul className="mt-8 space-y-2.5 text-[14px] text-night-ink-2">
            {["Monaco editor, saved straight to disk", "Real PTY terminal with Node, Python, tree, git", "Live preview of the dev server on its own port", "HAROUTER assistant with the open file as context"].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="size-1.5 shrink-0 rounded-full bg-[#4cc38a]" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <p className="font-mono text-[12px] text-night-ink-3">node server.mjs · local runtime</p>
      </aside>

      {/* Right: the form on paper */}
      <main className="flex flex-col justify-center px-5 py-12 sm:px-10">
        <div className="mx-auto w-full max-w-[360px]">
          <div className="mb-10 flex items-center gap-2 md:hidden">
            <span className="grid size-6 place-items-center rounded-[6px] bg-ink text-white">
              <Cloud size={14} strokeWidth={2} />
            </span>
            <span className="text-[16px] font-semibold tracking-[-0.01em] text-ink">CodeMind</span>
          </div>

          <h2 className="text-[28px] font-medium leading-tight tracking-[-0.02em] text-ink">
            {mode === "login" ? "Sign in" : "Create an account"}
          </h2>
          <p className="mt-2 text-[14px] leading-[1.6] text-ink-2">
            {mode === "login" ? "Use the email and password for your workspace." : "Your projects stay private to this account."}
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
                <span className="mb-1.5 block text-[13px] text-ink-2">Name (optional)</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  className="field"
                />
              </label>
            )}
            <label className="block">
              <span className="mb-1.5 block text-[13px] text-ink-2">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@example.com"
                className="field"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13px] text-ink-2">Password</span>
              <input
                type="password"
                required
                minLength={mode === "register" ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder={mode === "register" ? "At least 8 characters" : ""}
                className="field"
              />
            </label>

            {error && <p className="rounded-[10px] border border-bad/25 bg-bad/5 px-3 py-2 text-[13px] text-bad">{error}</p>}

            <button type="submit" disabled={busy || !email.trim() || !password} className="btn btn-primary w-full">
              {busy && <Loader2 size={16} strokeWidth={1.5} className="animate-spin" />}
              {mode === "login" ? "Sign in" : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-[14px] text-ink-2">
            {mode === "login" ? "No account yet?" : "Already have an account?"}{" "}
            <button
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError(null);
              }}
              className="font-medium text-accent transition-colors hover:text-accent-2"
            >
              {mode === "login" ? "Create one" : "Sign in"}
            </button>
          </p>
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
