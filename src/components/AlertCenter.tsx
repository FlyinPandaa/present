"use client";

import { useEffect, useRef, useState } from "react";

import {
  collectDueAlerts,
} from "@/lib/alerts/evaluate";
import {
  addDisplayAlerts,
  dismissAlert,
  toDisplayAlerts,
  type AlertState,
  type DisplayAlert,
} from "@/lib/alerts/queue";
import type { Session } from "@/lib/store/model";

type AlertCenterProps = {
  session: Session;
  messageTouchedAt: Readonly<Record<string, string>>;
  soundEnabled: boolean;
  onAlertsFired: (alertIds: string[]) => void;
  onPlaySound: () => void;
  onViewStudent: (studentId: string) => void;
};

export function AlertCenter({
  session,
  messageTouchedAt,
  soundEnabled,
  onAlertsFired,
  onPlaySound,
  onViewStudent,
}: AlertCenterProps) {
  const [alerts, setAlerts] = useState<AlertState>({
    active: [],
    queued: [],
  });
  useEffect(() => {
    const processDueAlerts = (now: number) => {
      const due = collectDueAlerts(session, now, messageTouchedAt);
      if (due.length === 0) return;

      onAlertsFired(due.map((alert) => alert.id));
      setAlerts((current) => addDisplayAlerts(current, toDisplayAlerts(due)));
      if (soundEnabled) onPlaySound();
    };

    processDueAlerts(Date.now());
    const worker = new Worker(
      new URL("../workers/ticker.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = (event: MessageEvent<number>) => {
      processDueAlerts(event.data);
    };
    const handleFocus = () => processDueAlerts(Date.now());
    window.addEventListener("focus", handleFocus);

    return () => {
      worker.terminate();
      window.removeEventListener("focus", handleFocus);
    };
  }, [messageTouchedAt, onAlertsFired, onPlaySound, session, soundEnabled]);

  const pendingCount = alerts.active.length + alerts.queued.length;
  useEffect(() => {
    document.title = pendingCount
      ? `(${pendingCount}) Present — Action Needed`
      : "Present — CamCheck";
    return () => {
      document.title = "Present — CamCheck";
    };
  }, [pendingCount]);

  const dismiss = (alertId: string) => {
    setAlerts((current) => dismissAlert(current, alertId));
  };

  return (
    <section aria-label="Action alerts" aria-live="polite" className="fixed right-4 top-4 z-[60] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2">
      {alerts.active.map((alert) => (
        <AlertToast
          key={alert.id}
          alert={alert}
          onDismiss={() => dismiss(alert.id)}
          onView={() => {
            onViewStudent(alert.studentId);
            dismiss(alert.id);
          }}
        />
      ))}
    </section>
  );
}

function AlertToast({
  alert,
  onDismiss,
  onView,
}: {
  alert: DisplayAlert;
  onDismiss: () => void;
  onView: () => void;
}) {
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => dismissRef.current(), 6_000);
    return () => window.clearTimeout(timeoutId);
  }, [alert.id]);

  return (
    <div role="alert" className="rounded-[12px] border border-border bg-bg p-4 shadow-xl">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-status-amber-bg text-sm font-bold text-status-amber">!</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-5 text-text">{alert.message}</p>
          <div className="mt-3 flex gap-3">
            <button type="button" onClick={onView} className="text-xs font-semibold text-accent hover:underline">View</button>
            <button type="button" onClick={onDismiss} className="text-xs font-semibold text-text-muted hover:text-text">Dismiss</button>
          </div>
        </div>
      </div>
    </div>
  );
}
