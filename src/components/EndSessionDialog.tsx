type EndSessionDialogProps = {
  meetingId: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function EndSessionDialog({
  meetingId,
  busy,
  onCancel,
  onConfirm,
}: EndSessionDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/45 p-4 backdrop-blur-[2px]">
      <section
        aria-labelledby="end-session-title"
        aria-modal="true"
        role="alertdialog"
        className="w-full max-w-md rounded-[16px] border border-border bg-bg p-6 shadow-2xl"
      >
        <h2 id="end-session-title" className="text-xl font-bold text-text">
          End this session?
        </h2>
        <p className="mt-2 text-sm leading-6 text-text-muted">
          Present will download the Excel record for meeting {meetingId}. You
          can reopen the session for 10 minutes before its browser data is
          cleared.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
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
