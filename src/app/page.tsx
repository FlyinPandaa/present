"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { LogoMark } from "@/components/LogoMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LocalStorageStore, SessionDataError } from "@/lib/store/localStorageStore";
import {
  formatSessionDate,
  getLocalDateKey,
  sessionIdFor,
} from "@/lib/time";

export default function StartPage() {
  const router = useRouter();
  const store = useMemo(() => new LocalStorageStore(), []);
  const [date] = useState(() => getLocalDateKey());
  const [meetingId, setMeetingId] = useState("");
  const [roster, setRoster] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [hasExistingSession, setHasExistingSession] = useState(false);

  useEffect(() => {
    store.clearExpiredSessions();
  }, [store]);

  const normalizedMeetingId = meetingId.trim();
  const validMeetingId =
    normalizedMeetingId.length > 0 && /^[\d\s]+$/.test(normalizedMeetingId);
  const handleMeetingIdChange = (value: string) => {
    setMeetingId(value);
    setError(null);
    const normalized = value.trim();
    const valid = normalized.length > 0 && /^[\d\s]+$/.test(normalized);
    setHasExistingSession(
      valid && Boolean(store.loadSession(sessionIdFor(normalized, date))),
    );
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!validMeetingId) {
      setError("Enter a Zoom Meeting ID using numbers and spaces.");
      return;
    }

    try {
      store.clearExpiredSessions();
      store.startSession({
        meetingId: normalizedMeetingId,
        date,
        rosterNames: roster
          .split(/\r?\n/)
          .map((name) => name.trim())
          .filter(Boolean),
      });
      router.push("/camcheck");
    } catch (caught) {
      setError(
        caught instanceof SessionDataError
          ? caught.message
          : "Present could not start this session.",
      );
    }
  };

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-bg text-text">
      <header className="flex h-14 items-center border-b border-border px-6 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="text-accent">
            <LogoMark />
          </span>
          <span className="text-lg font-bold tracking-[-0.02em]">Present</span>
          <span className="rounded-full bg-accent-tint px-3 py-1.5 text-sm font-semibold text-accent">
            CamCheck
          </span>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-xs font-medium text-text-muted sm:inline">Local pilot</span>
          <ThemeToggle />
        </div>
      </header>

      <section className="relative isolate flex min-h-[calc(100vh-3.5rem)] items-center justify-center overflow-hidden px-5 py-12">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 -z-10 h-72 bg-[radial-gradient(circle_at_top,#e6f4f2_0%,transparent_68%)] opacity-80 dark:hidden"
        />

        <div className="w-full max-w-xl">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-[14px] bg-accent text-white shadow-[0_8px_24px_rgba(14,124,116,0.2)]">
              <LogoMark compact />
            </div>
            <h1 className="text-[28px] font-bold tracking-[-0.03em] text-text">
              Start today&apos;s CamCheck
            </h1>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              Run the re-engagement workflow beside Zoom and keep every next
              action clear.
            </p>
          </div>

          <form
            className="rounded-[16px] border border-border bg-bg p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_rgba(16,24,40,0.08)] sm:p-8"
            onSubmit={handleSubmit}
          >
            <div className="mb-6 flex items-center justify-between rounded-[10px] bg-surface px-4 py-3">
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
                Session date
              </span>
              <time
                className="text-sm font-semibold text-text-2"
                suppressHydrationWarning
              >
                {formatSessionDate(date)}
              </time>
            </div>

            <label
              className="mb-2 block text-sm font-semibold text-text-2"
              htmlFor="meeting-id"
            >
              Zoom Meeting ID
            </label>
            <input
              id="meeting-id"
              name="meetingId"
              inputMode="numeric"
              autoComplete="off"
              value={meetingId}
              onChange={(event) => handleMeetingIdChange(event.target.value)}
              aria-describedby={error ? "meeting-error" : undefined}
              aria-invalid={Boolean(error)}
              className="h-[54px] w-full rounded-[14px] border border-border-strong bg-bg px-4 font-mono text-lg font-medium tracking-[0.06em] text-text shadow-[0_1px_2px_rgba(16,24,40,0.04)] outline-none transition placeholder:font-sans placeholder:text-sm placeholder:tracking-normal placeholder:text-placeholder focus:border-accent focus:ring-4 focus:ring-accent-tint"
              placeholder="842 1937 5520"
            />
            {error && (
              <p id="meeting-error" className="mt-2 text-sm text-status-red" role="alert">
                {error}
              </p>
            )}

            <details className="mt-5 rounded-[10px] border border-border bg-surface open:bg-bg">
              <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-text-2 outline-none focus-visible:ring-2 focus-visible:ring-accent">
                <span className="mr-2 text-accent">+</span>
                Paste a class roster{" "}
                <span className="font-normal text-text-muted">(optional)</span>
              </summary>
              <div className="border-t border-border p-4">
                <label className="sr-only" htmlFor="roster">
                  Class roster, one student per line
                </label>
                <textarea
                  id="roster"
                  name="roster"
                  rows={5}
                  value={roster}
                  onChange={(event) => setRoster(event.target.value)}
                  className="w-full resize-y rounded-[10px] border border-border-strong bg-bg px-3 py-2.5 text-sm text-text outline-none placeholder:text-placeholder focus:border-accent focus:ring-4 focus:ring-accent-tint"
                  placeholder="One student name per line"
                />
                <p className="mt-2 text-xs leading-5 text-text-muted">
                  Roster names are used only for autocomplete and remain on
                  this laptop.
                </p>
              </div>
            </details>

            <button
              type="submit"
              className="mt-6 flex h-11 w-full items-center justify-center rounded-[10px] bg-accent px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-tint"
            >
              {hasExistingSession ? "Resume session" : "Start session"}
              <span aria-hidden="true" className="ml-2 text-base">
                →
              </span>
            </button>

            <p className="mt-4 text-center text-xs leading-5 text-text-muted">
              Keep Present open in its own browser window beside Zoom.
            </p>
          </form>

          <p className="mt-5 text-center text-xs text-placeholder">
            Session data stays in this browser and is never sent to Zoom.
          </p>
        </div>
      </section>
    </main>
  );
}
