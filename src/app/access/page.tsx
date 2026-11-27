"use client";

import { useState } from "react";

import { LogoMark } from "@/components/LogoMark";
import { ThemeToggle } from "@/components/ThemeToggle";

type AccessResponse = {
  ok: boolean;
  error?: string;
  redirectTo?: "/" | "/camcheck";
};

export default function AccessPage() {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const params = new URLSearchParams(window.location.search);
      const response = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ code, next: params.get("next") }),
      });
      const result = (await response.json()) as AccessResponse;
      if (!response.ok || !result.ok || !result.redirectTo) {
        setError(result.error ?? "Access code could not be verified.");
        return;
      }
      window.location.assign(result.redirectTo);
    } catch {
      setError("Access code could not be verified.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-bg text-text">
      <header className="flex h-14 items-center border-b border-border px-6 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="text-accent"><LogoMark /></span>
          <span className="text-lg font-bold tracking-[-0.02em]">Present</span>
          <span className="rounded-full bg-accent-tint px-3 py-1.5 text-sm font-semibold text-accent">CamCheck</span>
        </div>
        <div className="ml-auto"><ThemeToggle /></div>
      </header>

      <section className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-5 py-12">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md rounded-[16px] border border-border bg-bg p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_rgba(16,24,40,0.08)] sm:p-8"
        >
          <div className="mb-6 text-center">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-[14px] bg-accent text-white"><LogoMark compact /></div>
            <h1 className="text-2xl font-bold tracking-[-0.03em]">Enter access code</h1>
            <p className="mt-2 text-sm leading-6 text-text-muted">Ask the pilot owner for the current code.</p>
          </div>

          <label htmlFor="access-code" className="mb-2 block text-sm font-semibold text-text-2">Access code</label>
          <input
            id="access-code"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            className="h-[54px] w-full rounded-[14px] border border-border-strong bg-bg px-4 text-center font-mono text-lg font-semibold tracking-[0.14em] text-text outline-none transition focus:border-accent focus:ring-4 focus:ring-accent-tint"
            aria-describedby={error ? "access-error" : undefined}
            aria-invalid={Boolean(error)}
          />
          {error && <p id="access-error" role="alert" className="mt-2 text-sm text-status-red">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 flex h-11 w-full items-center justify-center rounded-[10px] bg-accent px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-tint disabled:cursor-not-allowed disabled:opacity-55"
          >
            {submitting ? "Checking…" : "Continue"}
          </button>
        </form>
      </section>
    </main>
  );
}
