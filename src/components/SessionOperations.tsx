"use client";

import { useEffect, useMemo, useState } from "react";

import { copyChatText, copyText } from "@/lib/clipboard";
import { buildWaitingRoomMessage, formatMinuteMark } from "@/lib/messages/build";
import {
  formatRemovalLogLine,
  latestWaitingRoomDeadline,
} from "@/lib/operations";
import type { SessionEvent, Student } from "@/lib/store/model";
import { statusLabel } from "@/lib/students";
import { formatCountdown } from "@/lib/time";
import type { WorkflowAction } from "@/lib/workflow/machine";

type SessionOperationsProps = {
  students: Student[];
  events: SessionEvent[];
  readOnly: boolean;
  onAction: (studentId: string, action: WorkflowAction) => string | null;
  onBulkAction: (studentIds: string[], action: WorkflowAction) => string | null;
  onWaitingMessageInteraction: (studentIds: string[]) => void;
};

export function SessionOperations({
  students,
  events,
  readOnly,
  onAction,
  onBulkAction,
  onWaitingMessageInteraction,
}: SessionOperationsProps) {
  const readyToMove = students.filter(
    (student) =>
      student.stage === "prompt2_sent" &&
      !student.statuses.includes("moving_vehicle"),
  );
  const waiting = students.filter(
    (student) => student.stage === "waiting_room",
  );
  const removed = useMemo(
    () =>
      students
        .filter((student) => student.stage === "removed")
        .sort((left, right) =>
          (left.removedAt ?? "").localeCompare(right.removedAt ?? ""),
        ),
    [students],
  );
  const [moveSelection, setMoveSelection] = useState<Set<string>>(new Set());
  const [admitSelection, setAdmitSelection] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [waitingOpen, setWaitingOpen] = useState(false);
  const [removalOpen, setRemovalOpen] = useState(false);
  const selectedMoveIds = readyToMove
    .filter(({ id }) => moveSelection.has(id))
    .map(({ id }) => id);
  const selectedAdmitIds = waiting
    .filter(({ id }) => admitSelection.has(id))
    .map(({ id }) => id);

  const applySingle = (studentId: string, action: WorkflowAction) => {
    setError(onAction(studentId, action));
  };

  const applyBulk = (
    studentIds: string[],
    action: WorkflowAction,
    clearSelection: () => void,
  ) => {
    const actionError = onBulkAction(studentIds, action);
    setError(actionError);
    if (!actionError) clearSelection();
  };

  const copyWaitingMessage = async () => {
    const latestDeadline = latestWaitingRoomDeadline(waiting);
    if (!latestDeadline) return;
    onWaitingMessageInteraction(waiting.map(({ id }) => id));
    const success = await copyChatText(
      buildWaitingRoomMessage(formatMinuteMark(latestDeadline)),
    );
    setCopied(success ? "waiting" : null);
    if (!success) setError("Copy failed. Select the message from a student panel and copy it manually.");
  };

  const removalLines = removed.map((student) =>
    formatRemovalLogLine(
      student,
      events.filter((event) => event.studentId === student.id),
    ),
  );

  return (
    <section className="grid gap-4" aria-label="Session operations">
      <div className="overflow-hidden rounded-[14px] border border-status-purple/30 bg-bg">
        <div className="flex items-center justify-between gap-3 border-b border-status-purple/20 bg-status-purple-bg px-4 py-3">
          <button
            type="button"
            aria-expanded={waitingOpen}
            aria-controls="waiting-room-operations"
            onClick={() => setWaitingOpen((open) => !open)}
            className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-status-purple/20"
          >
            <span>
              <span className="block text-sm font-semibold text-status-purple">Waiting room queue</span>
              <span className="mt-0.5 block text-xs text-text-muted">
                {waiting.length} waiting · {readyToMove.length} ready to move
              </span>
            </span>
            <span aria-hidden="true" className={`text-sm text-status-purple transition-transform ${waitingOpen ? "rotate-180" : ""}`}>▾</span>
          </button>
          <button
            type="button"
            onClick={() => void copyWaitingMessage()}
            disabled={readOnly || waiting.length === 0}
            className="shrink-0 rounded-[8px] border border-status-purple/30 bg-bg px-3 py-2 text-xs font-semibold text-status-purple hover:bg-status-purple-bg disabled:cursor-not-allowed disabled:opacity-45"
          >
            {copied === "waiting" ? "Copied" : "Copy message"}
          </button>
        </div>

        {waitingOpen && (
          <div id="waiting-room-operations">
        {readyToMove.length > 0 && (
          <div className="border-b border-border p-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
              Ready to move
            </p>
            <div className="space-y-2">
              {readyToMove.map((student) => (
                <SelectionRow
                  key={student.id}
                  student={student}
                  checked={moveSelection.has(student.id)}
                  disabled={readOnly}
                  onToggle={() =>
                    setMoveSelection((current) => toggleSelection(current, student.id))
                  }
                />
              ))}
            </div>
            <button
              type="button"
              disabled={readOnly || selectedMoveIds.length === 0}
              onClick={() =>
                applyBulk(
                  selectedMoveIds,
                  { type: "moved_to_wr" },
                  () => setMoveSelection(new Set()),
                )
              }
              className="mt-3 h-9 w-full rounded-[8px] bg-status-purple px-3 text-xs font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              Move selected to waiting room ({selectedMoveIds.length})
            </button>
          </div>
        )}

        <div className="p-4">
          {waiting.length === 0 ? (
            <p className="py-6 text-center text-xs text-text-muted">
              No students are currently in the waiting room.
            </p>
          ) : (
            <div className="space-y-3">
              {waiting.map((student) => (
                <div key={student.id} className="rounded-[10px] border border-border bg-surface p-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${student.displayName} to admit`}
                      checked={admitSelection.has(student.id)}
                      disabled={readOnly}
                      onChange={() =>
                        setAdmitSelection((current) => toggleSelection(current, student.id))
                      }
                      className="mt-1 size-4 accent-[var(--present-purple)]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-text">{student.displayName}</p>
                      <p className="mt-0.5 text-xs text-text-muted">
                        {student.statuses.map(statusLabel).join(", ")}
                      </p>
                      {student.timerEndsAt && (
                        <div className="mt-2 flex items-center justify-between gap-3 text-xs">
                          <span className="text-text-muted">
                            Admit at {formatAdmitTime(student.timerEndsAt)}
                          </span>
                          <Countdown timerEndsAt={student.timerEndsAt} />
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => applySingle(student.id, { type: "admitted" })}
                    className="mt-3 h-8 w-full rounded-[7px] border border-status-purple/30 bg-bg text-xs font-semibold text-status-purple hover:bg-status-purple-bg disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Mark admitted
                  </button>
                </div>
              ))}
              <button
                type="button"
                disabled={readOnly || selectedAdmitIds.length === 0}
                onClick={() =>
                  applyBulk(
                    selectedAdmitIds,
                    { type: "admitted" },
                    () => setAdmitSelection(new Set()),
                  )
                }
                className="h-9 w-full rounded-[8px] bg-status-purple px-3 text-xs font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Admit selected ({selectedAdmitIds.length})
              </button>
            </div>
          )}
        </div>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-[14px] border border-border bg-bg">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
          <button
            type="button"
            aria-expanded={removalOpen}
            aria-controls="removal-log-entries"
            onClick={() => setRemovalOpen((open) => !open)}
            className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-tint"
          >
            <span>
              <span className="block text-sm font-semibold text-text">Removal log</span>
              <span className="mt-0.5 block text-xs text-text-muted">{removed.length} removed this session</span>
            </span>
            <span aria-hidden="true" className={`text-sm text-text-muted transition-transform ${removalOpen ? "rotate-180" : ""}`}>▾</span>
          </button>
          <button
            type="button"
            disabled={removed.length === 0}
            onClick={async () => {
              const success = await copyText(removalLines.join("\n"));
              setCopied(success ? "all-removals" : null);
              if (!success) setError("Copy failed. Select the removal lines and copy them manually.");
            }}
            className="rounded-[8px] border border-border bg-bg px-3 py-2 text-xs font-semibold text-accent hover:bg-selected-row disabled:cursor-not-allowed disabled:opacity-45"
          >
            {copied === "all-removals" ? "Copied all" : "Copy all"}
          </button>
        </div>
        {removalOpen && (removed.length === 0 ? (
          <p id="removal-log-entries" className="px-4 py-10 text-center text-xs text-text-muted">
            No removals recorded this session.
          </p>
        ) : (
          <div id="removal-log-entries" className="divide-y divide-border">
            {removed.map((student) => {
              const line = formatRemovalLogLine(
                student,
                events.filter((event) => event.studentId === student.id),
              );
              return (
                <div key={student.id} className="p-4">
                  <pre className="whitespace-pre-wrap font-mono text-xs leading-5 text-text-2">{line}</pre>
                  <button
                    type="button"
                    onClick={async () => {
                      const success = await copyText(line);
                      setCopied(success ? student.id : null);
                      if (!success) setError("Copy failed. Select the removal line and copy it manually.");
                    }}
                    className="mt-2 text-xs font-semibold text-accent hover:underline"
                  >
                    {copied === student.id ? "Copied" : "Copy for Slack thread"}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-[8px] bg-status-red-bg p-3 text-xs font-semibold text-status-red lg:col-span-2">
          {error}
        </p>
      )}
    </section>
  );
}

function SelectionRow({
  student,
  checked,
  disabled,
  onToggle,
}: {
  student: Student;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="flex items-center gap-3 rounded-[8px] border border-border bg-surface px-3 py-2">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onToggle}
        className="size-4 accent-[var(--present-purple)]"
      />
      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-text-2">
        {student.displayName}
      </span>
      <span className="truncate text-xs text-text-muted">
        {student.statuses.map(statusLabel).join(", ")}
      </span>
    </label>
  );
}

function Countdown({ timerEndsAt }: { timerEndsAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, []);
  const difference = new Date(timerEndsAt).getTime() - now;
  return (
    <span className={`font-mono font-semibold ${difference <= 0 ? "text-status-red" : "text-status-purple"}`}>
      {difference <= 0
        ? `+${formatCountdown(Math.abs(difference))}`
        : formatCountdown(difference)}
    </span>
  );
}

function toggleSelection(current: Set<string>, studentId: string): Set<string> {
  const next = new Set(current);
  if (next.has(studentId)) next.delete(studentId);
  else next.add(studentId);
  return next;
}

function formatAdmitTime(timerEndsAt: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timerEndsAt));
}
