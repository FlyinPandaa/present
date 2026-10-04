"use client";

import { useEffect, useState } from "react";

import { formatClock, formatHeaderDate } from "@/lib/time";

import { LogoMark } from "./LogoMark";
import { ThemeToggle } from "./ThemeToggle";

type HeaderProps = {
  meetingId: string;
  date: string;
  practiceMode: boolean;
  readOnly: boolean;
  soundEnabled: boolean;
  onSoundToggle: () => void;
  onSettings: () => void;
  onEndSession: () => void;
};

export function Header({
  meetingId,
  date,
  practiceMode,
  readOnly,
  soundEnabled,
  onSoundToggle,
  onSettings,
  onEndSession,
}: HeaderProps) {
  const [now, setNow] = useState(() => new Date());
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <header className="relative flex h-14 shrink-0 items-center gap-3 border-b border-border bg-bg px-5 lg:px-8">
      <span className="text-accent">
        <LogoMark />
      </span>
      <span className="text-lg font-bold tracking-[-0.02em]">Present</span>
      {practiceMode && (
        <span className="rounded-full bg-status-amber-bg px-2.5 py-1 text-[11px] font-bold tracking-[0.08em] text-status-amber">
          PRACTICE
        </span>
      )}
      <span className="rounded-full bg-accent-tint px-3 py-1.5 text-sm font-semibold text-accent">
        CamCheck
      </span>

      <div className="relative ml-auto">
        <button
          type="button"
          aria-expanded={detailsOpen}
          aria-controls="session-details"
          onClick={() => setDetailsOpen((open) => !open)}
          className="inline-flex h-9 items-center gap-2 rounded-[9px] border border-border-strong bg-bg px-3 text-sm font-semibold text-text-2 transition hover:bg-surface focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-tint"
        >
          Session details
          <span
            aria-hidden="true"
            className={`text-xs text-text-muted transition-transform ${detailsOpen ? "rotate-180" : ""}`}
          >
            ▾
          </span>
        </button>
        {detailsOpen && (
          <div
            id="session-details"
            className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 rounded-[10px] border border-border bg-bg p-4 shadow-xl"
          >
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
              <dt className="text-text-muted">Meeting</dt>
              <dd className="text-right font-mono font-semibold text-text">
                {meetingId}
              </dd>
              <dt className="text-text-muted">Date</dt>
              <dd className="text-right font-semibold text-text">
                {formatHeaderDate(date)}
              </dd>
              <dt className="text-text-muted">Current time</dt>
              <dd className="text-right font-mono font-semibold tabular-nums text-text">
                <time suppressHydrationWarning>{formatClock(now)}</time>
              </dd>
            </dl>
          </div>
        )}
      </div>

      <button
        type="button"
        aria-pressed={soundEnabled}
        aria-label={soundEnabled ? "Turn sound alerts off" : "Turn sound alerts on"}
        title={soundEnabled ? "Sound alerts are on" : "Sound alerts are off"}
        onClick={onSoundToggle}
        disabled={readOnly}
        className={`inline-flex h-9 items-center gap-2 rounded-[9px] border px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-45 ${
          soundEnabled
            ? "border-status-green bg-status-green text-white hover:opacity-90 focus-visible:ring-status-green-bg"
            : "border-border-strong bg-bg text-text-2 hover:bg-surface focus-visible:ring-accent-tint"
        }`}
      >
        <span aria-hidden="true">♪</span>
        Sound
      </button>

      <button
        type="button"
        onClick={onSettings}
        disabled={readOnly}
        className="inline-flex h-9 items-center rounded-[9px] border border-border-strong bg-bg px-3 text-sm font-semibold text-text-2 transition hover:bg-surface focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-tint disabled:cursor-not-allowed disabled:opacity-45"
      >
        Settings
      </button>
      <ThemeToggle />
      <button
        type="button"
        onClick={onEndSession}
        disabled={readOnly}
        className="hidden h-9 items-center rounded-[9px] border border-status-red bg-status-red px-3 text-sm font-semibold text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-status-red-bg disabled:cursor-not-allowed disabled:opacity-45 sm:inline-flex"
      >
        End session
      </button>
    </header>
  );
}
