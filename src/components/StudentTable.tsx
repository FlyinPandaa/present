"use client";

import { useEffect, useState } from "react";

import { copyChatText } from "@/lib/clipboard";
import {
  buildMoveNotice,
  buildRemovalMessage,
  buildReturnMessage,
  buildWaitingRoomMessage,
  effectiveTimerSeconds,
  formatMinuteMark,
} from "@/lib/messages/build";
import type { SessionSettings, Student } from "@/lib/store/model";
import {
  isNewStudent,
  matchesFilter,
  sortStudentsByUrgency,
  stageLabel,
  statusLabel,
  type StudentFilter,
} from "@/lib/students";
import { formatCountdown } from "@/lib/time";
import type { WorkflowAction } from "@/lib/workflow/machine";
import type {
  PendingPrompt,
  PromptWorkflowAction,
} from "@/lib/workflow/promptDelay";

type StudentTableProps = {
  students: Student[];
  settings: SessionSettings;
  query: string;
  filter: StudentFilter;
  readOnly: boolean;
  selectedStudentId: string | null;
  pendingPrompts: Record<string, PendingPrompt>;
  onFilterChange: (filter: StudentFilter) => void;
  onSelect: (studentId: string) => void;
  onPromptAction: (student: Student, action: PromptWorkflowAction) => Promise<string | null>;
  onAction: (studentId: string, action: WorkflowAction) => string | null;
};

const FILTERS: ReadonlyArray<{ value: StudentFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "workflow", label: "In workflow" },
  { value: "waiting_room", label: "Waiting room" },
  { value: "resolved", label: "Resolved" },
  { value: "cleared", label: "Exception" },
  { value: "removed", label: "Removed" },
];

export function StudentTable({
  students,
  settings,
  query,
  filter,
  readOnly,
  selectedStudentId,
  pendingPrompts,
  onFilterChange,
  onSelect,
  onPromptAction,
  onAction,
}: StudentTableProps) {
  const normalizedQuery = query.trim().toLocaleLowerCase("en-US");
  const visibleStudents = sortStudentsByUrgency(students).filter((student) => {
    const matchesQuery =
      !normalizedQuery ||
      student.displayName.toLocaleLowerCase("en-US").includes(normalizedQuery) ||
      student.normalizedName.includes(normalizedQuery);
    return matchesQuery && matchesFilter(student, filter);
  });

  return (
    <section className="min-w-0">
      <div className="mb-3 flex flex-wrap gap-1 rounded-[12px] border border-border-strong bg-surface p-1.5 shadow-sm sm:w-fit" role="group" aria-label="Student filters">
        {FILTERS.map((item) => {
          const count = students.filter((student) => matchesFilter(student, item.value)).length;
          const active = filter === item.value;
          return (
            <button
              type="button"
              key={item.value}
              onClick={() => onFilterChange(item.value)}
              aria-pressed={active}
              className={`h-8 rounded-[8px] px-3 text-xs font-semibold transition ${
                active
                  ? "bg-accent text-white shadow-sm"
                  : "text-text-muted hover:text-text"
              }`}
            >
              {item.label}{" "}
              <span className={`font-mono font-medium ${active ? "text-white dark:text-bg" : "text-placeholder"}`}>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        {visibleStudents.length === 0 ? (
          <div className="flex min-h-44 items-center justify-center rounded-[14px] border border-border bg-surface px-6 text-center">
            <div>
              <p className="text-sm font-semibold text-text-2">
                {students.length === 0
                  ? "No students flagged yet. Type a name above to add one."
                  : "No students match this search and filter."}
              </p>
              {students.length > 0 && (
                <p className="mt-1 text-xs text-text-muted">
                  Clear the search or choose another filter.
                </p>
              )}
            </div>
          </div>
        ) : (
          visibleStudents.map((student) => (
            <StudentRow
              key={student.id}
              student={student}
              settings={settings}
              readOnly={readOnly}
              selected={student.id === selectedStudentId}
              pendingPrompt={pendingPrompts[student.id]}
              onSelect={onSelect}
              onPromptAction={onPromptAction}
              onAction={onAction}
            />
          ))
        )}
      </div>
    </section>
  );
}

function StudentRow({
  student,
  settings,
  readOnly,
  selected,
  pendingPrompt,
  onSelect,
  onPromptAction,
  onAction,
}: {
  student: Student;
  settings: SessionSettings;
  readOnly: boolean;
  selected: boolean;
  pendingPrompt?: PendingPrompt;
  onSelect: (studentId: string) => void;
  onPromptAction: (student: Student, action: PromptWorkflowAction) => Promise<string | null>;
  onAction: (studentId: string, action: WorkflowAction) => string | null;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!student.timerEndsAt) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, [student.timerEndsAt]);

  const overdue = student.timerEndsAt
    ? now >= new Date(student.timerEndsAt).getTime()
    : false;
  const rowTone = overdue
    ? "border-status-red/40 bg-status-red-bg motion-safe:animate-pulse"
    : selected
      ? "border-accent bg-selected-row"
      : "border-border bg-surface hover:border-border-strong";

  return (
    <div
      onClick={() => onSelect(student.id)}
      className={`grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-[14px] border px-4 py-3 focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 ${rowTone}`}
    >
      <button
        type="button"
        aria-pressed={selected}
        className="text-left outline-none"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-text">
            {student.displayName}
          </p>
          <p className="mt-0.5 text-xs text-placeholder">
            {isNewStudent(student) && (
              <span className="font-semibold text-accent">New · </span>
            )}
            {ordinal(student.flagCount)} flag
            <span>
              {" · "}
              {student.statuses.map(statusLabel).join(", ")}
            </span>
          </p>
          <p className="mt-1 text-xs text-text-muted">{stageLabel(student.stage)} · {nextStep(student)}</p>
        </div>
      </button>
      <div className="flex flex-col items-end gap-1" onClick={(event) => {
        if ((event.target as HTMLElement).closest("button")) event.stopPropagation();
      }}>
        <div aria-label="Time remaining">
          <RowTimer student={student} now={now} />
        </div>
        <RowAction
          student={student}
          settings={settings}
          readOnly={readOnly}
          pendingPrompt={pendingPrompt}
          onSelect={onSelect}
          onPromptAction={onPromptAction}
          onAction={onAction}
        />
      </div>
    </div>
  );
}

function RowAction({
  student,
  settings,
  readOnly,
  pendingPrompt,
  onSelect,
  onPromptAction,
  onAction,
}: {
  student: Student;
  settings: SessionSettings;
  readOnly: boolean;
  pendingPrompt?: PendingPrompt;
  onSelect: (studentId: string) => void;
  onPromptAction: (student: Student, action: PromptWorkflowAction) => Promise<string | null>;
  onAction: (studentId: string, action: WorkflowAction) => string | null;
}) {
  if (readOnly) return <ActionLabel label="View" />;

  const vehicle = student.statuses.includes("moving_vehicle");
  const outcomes = (
    <RowOutcomeActions
      student={student}
      onSelect={onSelect}
      onAction={onAction}
    />
  );
  const safetyAction = vehicle ? (
    <button
      type="button"
      onClick={() => {
        onSelect(student.id);
        onAction(student.id, { type: "remove_now_safety" });
      }}
      title="Record an immediate safety removal. No additional message is required."
      className="h-7 w-full rounded-[7px] border border-status-red px-2 text-[10px] font-semibold text-status-red hover:bg-status-red-bg"
    >
      Remove now
    </button>
  ) : null;

  if (student.stage === "flagged") {
    return (
      <div className="space-y-1">
        <PromptRowAction
          student={student}
          label="Prompt 1"
          action={{ type: "prompt1_sent" }}
          pendingPrompt={pendingPrompt}
          onSelect={onSelect}
          onPromptAction={onPromptAction}
        />
        {outcomes}
        {safetyAction}
      </div>
    );
  }

  if (student.stage === "prompt1_sent") {
    return (
      <div className="space-y-1">
        <PromptRowAction
          student={student}
          label="Prompt 2"
          action={{ type: "prompt2_sent" }}
          pendingPrompt={pendingPrompt}
          onSelect={onSelect}
          onPromptAction={onPromptAction}
        />
        {outcomes}
        {safetyAction}
      </div>
    );
  }

  if (student.stage === "prompt2_sent") {
    if (vehicle) {
      return <div className="space-y-1">{outcomes}{safetyAction}</div>;
    }
    return (
      <div className="space-y-1">
        <WaitingRoomRowActions
          student={student}
          settings={settings}
          onSelect={onSelect}
          onAction={onAction}
        />
        {outcomes}
      </div>
    );
  }

  if (student.stage === "waiting_room") {
    return (
      <div className="space-y-1">
        <ActionButton
          label="Admit"
          onClick={() => {
            onSelect(student.id);
            onAction(student.id, { type: "admitted" });
          }}
        />
        {outcomes}
      </div>
    );
  }

  if (student.stage === "returned") {
    return (
      <div className="space-y-1">
        <ReturnRowActions
          student={student}
          settings={settings}
          onSelect={onSelect}
          onAction={onAction}
        />
        {outcomes}
      </div>
    );
  }

  return <ActionLabel label="View" />;
}

function RowOutcomeActions({
  student,
  onSelect,
  onAction,
}: {
  student: Student;
  onSelect: (studentId: string) => void;
  onAction: (studentId: string, action: WorkflowAction) => string | null;
}) {
  return (
    <div className="flex flex-nowrap justify-end gap-1">
      <button
        type="button"
        onClick={() => {
          onSelect(student.id);
          onAction(student.id, { type: "resolve" });
        }}
        className="h-7 flex-1 rounded-[7px] border border-status-green/40 bg-status-green-bg px-2 text-[10px] font-semibold text-status-green hover:bg-status-green/20"
      >
        Resolved
      </button>
      <button
        type="button"
        onClick={() => {
          onSelect(student.id);
          onAction(student.id, { type: "clear" });
        }}
        className="h-7 flex-1 rounded-[7px] border border-status-blue/40 bg-status-blue-bg px-2 text-[10px] font-semibold text-status-blue hover:bg-status-blue/20"
      >
        Exception
      </button>
    </div>
  );
}

function PromptRowAction({
  student,
  label,
  action,
  pendingPrompt,
  onSelect,
  onPromptAction,
}: {
  student: Student;
  label: string;
  action: PromptWorkflowAction;
  pendingPrompt?: PendingPrompt;
  onSelect: (studentId: string) => void;
  onPromptAction: (student: Student, action: PromptWorkflowAction) => Promise<string | null>;
}) {
  const [error, setError] = useState<string | null>(null);
  const isPending = pendingPrompt?.action.type === action.type;

  if (isPending) {
    return <PromptCooldown startsAt={pendingPrompt.startsAt} />;
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <ActionButton
        label={label}
        onClick={() => {
          onSelect(student.id);
          void onPromptAction(student, action).then(setError);
        }}
      />
      {error && <span role="alert" className="max-w-28 text-right text-[10px] font-semibold text-status-red">Copy failed</span>}
    </div>
  );
}

function PromptCooldown({ startsAt }: { startsAt: number }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(interval);
  }, []);

  return <ActionLabel label={`Copied · ${formatCountdown(Math.max(0, startsAt - now))}`} />;
}

function WaitingRoomRowActions({
  student,
  settings,
  onSelect,
  onAction,
}: {
  student: Student;
  settings: SessionSettings;
  onSelect: (studentId: string) => void;
  onAction: (studentId: string, action: WorkflowAction) => string | null;
}) {
  const [moveCopied, setMoveCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const copyMoveNotice = async () => {
    onSelect(student.id);
    const copied = await copyChatText(buildMoveNotice(student.parsedName));
    setMoveCopied(copied);
    setError(copied ? null : "Copy failed");
  };

  const moveAndCopyRoomMessage = async () => {
    onSelect(student.id);
    const deadline = Date.now() + effectiveTimerSeconds(settings, "waitingRoomS") * 1_000;
    const copied = await copyChatText(buildWaitingRoomMessage(formatMinuteMark(deadline)));
    if (!copied) {
      setError("Copy failed");
      return;
    }
    setError(onAction(student.id, { type: "moved_to_wr" }));
  };

  return (
    <div className="flex flex-nowrap justify-end gap-1">
      <button
        type="button"
        onClick={() => void copyMoveNotice()}
        title="Copy the message that tells the student they will be moved to the waiting room"
        className="min-h-8 rounded-[8px] border border-status-purple/40 bg-bg px-2 text-[10px] font-semibold text-status-purple hover:bg-status-purple-bg"
      >
        {moveCopied ? "Notice copied" : "1. Notice"}
      </button>
      <button
        type="button"
        onClick={() => void moveAndCopyRoomMessage()}
        title="After moving the student in Zoom, copy the waiting-room message and start the timer"
        className="min-h-8 rounded-[8px] bg-status-purple px-2 text-[10px] font-semibold text-white hover:opacity-90"
      >
        2. In room
      </button>
      {error && <span role="alert" className="max-w-28 text-right text-[10px] font-semibold text-status-red">{error}</span>}
    </div>
  );
}

function ReturnRowActions({
  student,
  settings,
  onSelect,
  onAction,
}: {
  student: Student;
  settings: SessionSettings;
  onSelect: (studentId: string) => void;
  onAction: (studentId: string, action: WorkflowAction) => string | null;
}) {
  const [returnCopied, setReturnCopied] = useState(Boolean(student.timerEndsAt));
  const [error, setError] = useState<string | null>(null);

  const copyReturnMessage = async () => {
    onSelect(student.id);
    const deadline = Date.now() + effectiveTimerSeconds(settings, "observeS") * 1_000;
    const copied = await copyChatText(buildReturnMessage(formatMinuteMark(deadline)));
    if (!copied) {
      setError("Copy failed");
      return;
    }
    setReturnCopied(true);
    setError(onAction(student.id, { type: "return_message_sent" }));
  };

  const copyRemovalMessage = async () => {
    onSelect(student.id);
    const copied = await copyChatText(buildRemovalMessage(student.parsedName));
    if (!copied) {
      setError("Copy failed");
      return;
    }
    setError(onAction(student.id, { type: "remove" }));
  };

  const canRemove = returnCopied || Boolean(student.timerEndsAt);

  return (
    <div className="flex flex-nowrap justify-end gap-1">
      <button
        type="button"
        onClick={() => void copyReturnMessage()}
        disabled={returnCopied}
        title="Copy the return message and start the two-minute follow-up timer"
        className="min-h-8 rounded-[8px] border border-accent/40 bg-bg px-2 text-[10px] font-semibold text-accent hover:bg-selected-row disabled:cursor-not-allowed disabled:opacity-55"
      >
        {returnCopied ? "Return sent" : "1. Return"}
      </button>
      <button
        type="button"
        onClick={() => void copyRemovalMessage()}
        disabled={!canRemove}
        title={canRemove ? "Copy the removal message and record removal" : "Send the return message first"}
        className="min-h-8 rounded-[8px] bg-status-red px-2 text-[10px] font-semibold text-white hover:bg-status-red/90 disabled:cursor-not-allowed disabled:opacity-45"
      >
        2. Remove
      </button>
      {error && <span role="alert" className="w-full text-right text-[10px] font-semibold text-status-red">{error}</span>}
    </div>
  );
}

function ActionButton({
  label,
  tone = "default",
  onClick,
}: {
  label: string;
  tone?: "default" | "danger";
  onClick: () => void;
}) {
  const colors = tone === "danger"
    ? "bg-status-red hover:bg-status-red/90"
    : "bg-accent hover:bg-accent-hover";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-8 items-center rounded-[8px] px-3 text-xs font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${colors}`}
    >
      {label}
    </button>
  );
}

function ActionLabel({ label }: { label: string }) {
  return (
    <span className="inline-flex h-8 items-center rounded-[8px] bg-subtle px-3 text-xs font-semibold text-text-muted">
      {label}
    </span>
  );
}

function nextStep(student: Student): string {
  if (student.stage === "flagged") return "Send Prompt 1";
  if (student.stage === "prompt1_sent") return "Send Prompt 2";
  if (student.stage === "prompt2_sent") {
    return student.statuses.includes("moving_vehicle") ? "Remove" : "Move to WR";
  }
  if (student.stage === "waiting_room") return "Admit";
  if (student.stage === "returned") return "Resolve or remove";
  if (student.stage === "resolved" || student.stage === "cleared") return "Re-flag if needed";
  return "Complete";
}

function RowTimer({ student, now }: { student: Student; now: number }) {
  if (!student.timerEndsAt) {
    return <span className="font-mono text-sm font-semibold text-status-amber">{student.stage === "flagged" ? "now" : "—"}</span>;
  }
  const difference = new Date(student.timerEndsAt).getTime() - now;
  return (
    <span className={`font-mono text-sm font-semibold ${difference <= 0 ? "text-status-red" : "text-status-amber"}`}>
      {difference <= 0 ? `+${formatCountdown(Math.abs(difference))}` : formatCountdown(difference)}
    </span>
  );
}

function ordinal(value: number): string {
  const remainder100 = value % 100;
  if (remainder100 >= 11 && remainder100 <= 13) return `${value}th`;
  if (value % 10 === 1) return `${value}st`;
  if (value % 10 === 2) return `${value}nd`;
  if (value % 10 === 3) return `${value}rd`;
  return `${value}th`;
}
