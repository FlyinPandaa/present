"use client";

import { useEffect, useRef } from "react";

type EndSessionDialogProps = {
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function EndSessionDialog({
  busy,
  onCancel,
  onConfirm,
}: EndSessionDialogProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();
    return () => previous?.focus();
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/45 p-4 backdrop-blur-[2px]">
      <section
        ref={dialogRef}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !busy) {
            event.preventDefault();
            onCancel();
          }
          if (event.key === "Tab") {
            const buttons = Array.from(dialogRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
            if (buttons.length === 0) return;
            const first = buttons[0];
            const last = buttons[buttons.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
          }
        }}
        aria-labelledby="end-session-title"
        aria-modal="true"
        role="alertdialog"
        className="w-full max-w-md rounded-[16px] border border-border bg-bg p-6 shadow-2xl"
      >
        <h2 id="end-session-title" className="text-xl font-bold text-text">
          End this session?
        </h2>
        <p className="mt-2 text-sm leading-6 text-text-muted">
          Present will download the Excel record for this session. You can
          reopen the session for 10 minutes before its browser data is cleared.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-10 rounded-[9px] border border-border-strong px-4 text-sm font-semibold text-text-2 hover:bg-surface disabled:opacity-50"
          >
            Keep session open
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="h-10 rounded-[9px] bg-status-red px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Ending…" : "End and download"}
          </button>
        </div>
      </section>
    </div>
  );
}
