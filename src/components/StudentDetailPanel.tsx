"use client";

import { useEffect, useState } from "react";

import { MessageCard } from "@/components/MessageCard";
import { defaultTemplateStatus } from "@/lib/messages/build";
import type {
  SessionSettings,
  Student,
  StudentStatus,
} from "@/lib/store/model";
import { stageLabel, statusLabel } from "@/lib/students";
import { formatCountdown } from "@/lib/time";
import {
  graceWindowEndsAt,
  type WorkflowAction,
} from "@/lib/workflow/machine";

type CorrectableStage = Extract<
  WorkflowAction,
  { type: "correct_stage" }
>["target"];
type TrackerStep =
  | "flagged"
  | "prompt1_sent"
  | "prompt2_sent"
  | "waiting_room"
  | "returned"
  | "outcome";

type StudentDetailPanelProps = {
  student: Student | null;
  students: Student[];
  settings: SessionSettings;
  readOnly: boolean;
  messageTouchedAt?: string;
  onRename: (studentId: string, displayName: string) => string | null;
  onAction: (studentId: string, action: WorkflowAction) => string | null;
  onMessageInteraction: (studentId: string) => void;
};

const CLEAR_TYPES: ReadonlyArray<{
  value: NonNullable<Student["clearedType"]>;
  label: string;
}> = [
  { value: "ada", label: "Approved accommodation" },
  { value: "two_devices", label: "Using two devices" },
  { value: "stationary_vehicle", label: "Vehicle is stationary" },
];

export function StudentDetailPanel({
  student,
  students,
  settings,
  readOnly,
  messageTouchedAt,
  onRename,
  onAction,
  onMessageInteraction,
}: StudentDetailPanelProps) {
  const [name, setName] = useState(student?.displayName ?? "");
  const [editingName, setEditingName] = useState(false);
  const [showClear, setShowClear] = useState(false);
  const [clearType, setClearType] = useState<NonNullable<Student["clearedType"]>>("ada");
  const [clearNote, setClearNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingStep, setPendingStep] = useState<TrackerStep | null>(null);
  const [templateStatus, setTemplateStatus] = useState<StudentStatus | null>(
    student ? defaultTemplateStatus(student) : null,
  );

  if (!student) {
    return (
      <aside className="flex min-h-72 items-center justify-center rounded-[14px] border border-border bg-surface px-8 text-center xl:sticky xl:top-5 xl:h-[calc(100vh-116px)]">
        <div>
          <p className="text-sm font-semibold text-text-2">Select a student</p>
          <p className="mt-1 text-xs text-text-muted">
            Their workflow, timer, and available actions will appear here.
          </p>
        </div>
      </aside>
    );
  }

  const vehicle = student.statuses.includes("moving_vehicle");
  const active = ["flagged", "prompt1_sent", "prompt2_sent", "waiting_room", "returned"].includes(student.stage);

  const runAction = (action: WorkflowAction) => {
    setError(onAction(student.id, action));
    setShowClear(false);
    setPendingStep(null);
  };

  const saveName = () => {
    const renameError = onRename(student.id, name);
    setError(renameError);
    if (!renameError) setEditingName(false);
  };

  return (
    <aside className="rounded-[14px] border border-border bg-bg xl:sticky xl:top-5 xl:max-h-[calc(100vh-116px)] xl:overflow-y-auto">
      <div className="border-b border-border p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="flex gap-2">
                <input
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") saveName();
                    if (event.key === "Escape") {
                      setName(student.displayName);
                      setEditingName(false);
                    }
                  }}
                  className="h-9 min-w-0 flex-1 rounded-[8px] border border-border px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
                  aria-label="Student name"
                />
                <button type="button" onClick={saveName} className="rounded-[8px] bg-accent px-3 text-xs font-semibold text-white">
                  Save
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h2 className="truncate text-lg font-semibold text-text">{student.displayName}</h2>
                {!readOnly && (
                  <button type="button" onClick={() => setEditingName(true)} className="text-xs font-semibold text-accent hover:underline">
                    Edit
                  </button>
                )}
              </div>
            )}
            <p className="mt-1 text-xs text-text-muted">
              {student.statuses.map(statusLabel).join(" · ")} · Flag {student.flagCount}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-subtle px-2.5 py-1 text-xs font-semibold text-text-2">
            {stageLabel(student.stage)}
          </span>
        </div>
      </div>

      <div className="space-y-5 p-5">
        <StepTracker
          student={student}
          vehicle={vehicle}
          readOnly={readOnly}
          onSelect={setPendingStep}
        />

        {pendingStep && (
          <ProgressCorrection
            step={pendingStep}
            onCancel={() => setPendingStep(null)}
            onCorrect={(target) => runAction({ type: "correct_stage", target })}
            onResolve={() => runAction({ type: "resolve" })}
            onException={() => {
              setPendingStep(null);
              setShowClear(true);
            }}
          />
        )}

        {student.timerEndsAt && (
          <TimerCard timerEndsAt={student.timerEndsAt} messageTouchedAt={messageTouchedAt} />
        )}

        {student.statuses.length > 1 && active && templateStatus && (
          <label className="block text-xs font-semibold text-text-2">
            Message template
            <select
              value={templateStatus}
              onChange={(event) => setTemplateStatus(event.target.value as StudentStatus)}
              className="mt-1.5 h-10 w-full rounded-[8px] border border-border bg-bg px-3 text-sm font-normal text-text outline-none focus:border-accent"
            >
              {student.statuses.map((status) => (
                <option key={status} value={status}>{statusLabel(status)}</option>
              ))}
            </select>
          </label>
        )}

        {(active || student.stage === "removed") && templateStatus && (
          <MessageCard
            key={`${student.id}:${student.stage}`}
            student={student}
            students={students}
            settings={settings}
            templateStatus={templateStatus}
            onInteraction={() => onMessageInteraction(student.id)}
          />
        )}

        {student.stage === "cleared" && (
          <div className="rounded-[10px] bg-status-blue-bg p-3 text-sm text-status-blue">
            <p className="font-semibold">Exception</p>
            {student.clearedNote && <p className="mt-1 text-xs">{student.clearedNote}</p>}
          </div>
        )}

        {error && <p role="alert" className="rounded-[8px] bg-status-red-bg p-3 text-xs font-semibold text-status-red">{error}</p>}

        {!readOnly && (
          <div className="space-y-3">
            <PrimaryStageAction student={student} vehicle={vehicle} onAction={runAction} />

            {active && (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => runAction({ type: "resolve" })} className="h-10 rounded-[8px] border border-border text-sm font-semibold text-text-2 hover:bg-surface">
                  Resolved
                </button>
                <button type="button" onClick={() => setShowClear((value) => !value)} aria-expanded={showClear} className="h-10 rounded-[8px] border border-border text-sm font-semibold text-text-2 hover:bg-surface">
                  Mark Exception
                </button>
              </div>
            )}

            {vehicle && active && (
              <button type="button" onClick={() => runAction({ type: "remove_now_safety" })} className="h-10 w-full rounded-[8px] border border-status-red text-sm font-semibold text-status-red hover:bg-status-red-bg">
                Remove now (safety)
              </button>
            )}

            {showClear && active && (
              <div className="space-y-3 rounded-[10px] border border-border bg-surface p-4">
                <label className="block text-xs font-semibold text-text-2">
                  Reason
                  <select value={clearType} onChange={(event) => setClearType(event.target.value as NonNullable<Student["clearedType"]>)} className="mt-1.5 h-10 w-full rounded-[8px] border border-border bg-bg px-3 text-sm font-normal text-text outline-none focus:border-accent">
                    {CLEAR_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-text-2">
                  Note (optional)
                  <textarea value={clearNote} onChange={(event) => setClearNote(event.target.value)} rows={2} className="mt-1.5 w-full resize-none rounded-[8px] border border-border bg-bg p-3 text-sm font-normal text-text outline-none focus:border-accent" />
                </label>
                <p className="text-xs text-text-muted">Do not enter medical or disability details.</p>
                <button type="button" onClick={() => runAction({ type: "clear", clearedType: clearType, note: clearNote })} className="h-10 w-full rounded-[8px] bg-accent text-sm font-semibold text-white hover:bg-accent-hover">
                  Confirm Exception
                </button>
              </div>
            )}

            {(student.stage === "resolved" || student.stage === "cleared") && (
              <button
                type="button"
                onClick={() => {
                  const confirmed = student.stage !== "cleared" || window.confirm("Re-flag this student marked as an Exception and begin a new workflow?");
                  if (confirmed) runAction({ type: "reflag", clearedConfirmed: confirmed });
                }}
                className="h-10 w-full rounded-[8px] bg-accent text-sm font-semibold text-white hover:bg-accent-hover"
              >
                Re-flag student
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

function PrimaryStageAction({ student, vehicle, onAction }: { student: Student; vehicle: boolean; onAction: (action: WorkflowAction) => void }) {
  const action = primaryAction(student, vehicle);
  if (!action) return null;
  return (
    <button type="button" onClick={() => onAction(action.action)} className="h-11 w-full rounded-[8px] bg-accent text-sm font-semibold text-white hover:bg-accent-hover">
      {action.label}
    </button>
  );
}

function primaryAction(student: Student, vehicle: boolean): { label: string; action: WorkflowAction } | null {
  if (student.stage === "flagged") return { label: "Sent Prompt 1", action: { type: "prompt1_sent" } };
  if (student.stage === "prompt1_sent") return { label: "Sent Prompt 2", action: { type: "prompt2_sent" } };
  if (student.stage === "prompt2_sent") return vehicle
    ? { label: "Remove from meeting", action: { type: "remove" } }
    : { label: "Move to waiting room", action: { type: "moved_to_wr" } };
  if (student.stage === "waiting_room") return { label: "Admit from waiting room", action: { type: "admitted" } };
  if (student.stage === "returned") return { label: "Remove from meeting", action: { type: "remove" } };
  return null;
}

function StepTracker({
  student,
  vehicle,
  readOnly,
  onSelect,
}: {
  student: Student;
  vehicle: boolean;
  readOnly: boolean;
  onSelect: (step: TrackerStep) => void;
}) {
  const steps: TrackerStep[] = vehicle
    ? ["flagged", "prompt1_sent", "prompt2_sent", "outcome"]
    : ["flagged", "prompt1_sent", "prompt2_sent", "waiting_room", "returned", "outcome"];
  const labels: Record<string, string> = { flagged: "Flagged", prompt1_sent: "Prompt 1", prompt2_sent: "Prompt 2", waiting_room: "Waiting room", returned: "Return", outcome: "Outcome" };
  const current: TrackerStep = ["resolved", "cleared", "removed"].includes(
    student.stage,
  )
    ? "outcome"
    : (student.stage as Exclude<TrackerStep, "outcome">);
  const currentIndex = steps.indexOf(current);
  return (
    <div>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">Progress</p>
      <ol className="flex items-start">
        {steps.map((step, index) => (
          <li key={step} className="flex min-w-0 flex-1 items-start last:flex-none">
            <div className="flex min-w-[38px] flex-col items-center">
              <button
                type="button"
                disabled={readOnly || index === currentIndex}
                aria-label={index === currentIndex ? `${labels[step]}, current step` : `Change progress to ${labels[step]}`}
                aria-current={index === currentIndex ? "step" : undefined}
                onClick={() => onSelect(step)}
                className={`flex h-7 w-7 items-center justify-center rounded-full border text-[10px] font-bold outline-none transition focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-default ${index <= currentIndex ? "border-accent bg-accent text-white" : "border-border bg-bg text-placeholder"} ${!readOnly && index !== currentIndex ? "cursor-pointer hover:scale-110 hover:border-accent" : ""}`}
              >
                {index + 1}
              </button>
              <span className={`mt-1 max-w-[70px] text-center text-[10px] leading-tight ${index === currentIndex ? "font-semibold text-text" : "text-text-muted"}`}>{labels[step]}</span>
            </div>
            {index < steps.length - 1 && <span className={`mt-3 h-px flex-1 ${index < currentIndex ? "bg-accent" : "bg-border"}`} />}
          </li>
        ))}
      </ol>
    </div>
  );
}

function ProgressCorrection({
  step,
  onCancel,
  onCorrect,
  onResolve,
  onException,
}: {
  step: TrackerStep;
  onCancel: () => void;
  onCorrect: (stage: CorrectableStage) => void;
  onResolve: () => void;
  onException: () => void;
}) {
  const labels: Record<TrackerStep, string> = {
    flagged: "Flagged",
    prompt1_sent: "Prompt 1",
    prompt2_sent: "Prompt 2",
    waiting_room: "Waiting room",
    returned: "Return",
    outcome: "Outcome",
  };

  return (
    <section
      aria-live="polite"
      className="rounded-[10px] border border-status-amber bg-status-amber-bg p-4"
    >
      <p className="text-sm font-semibold text-text">
        {step === "outcome" ? "Choose the correct outcome" : `Correct progress to ${labels[step]}?`}
      </p>
      <p className="mt-1 text-xs leading-5 text-text-muted">
        {step === "outcome"
          ? "Use this only to record what already happened in Zoom."
          : step === "flagged"
            ? "This stops the current timer. Existing history stays in the audit log."
            : "A fresh timer starts now. This correction does not record a prompt as sent, and existing history stays in the audit log."}
      </p>

      {step === "outcome" ? (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button type="button" onClick={onResolve} className="min-h-10 rounded-[8px] border border-border bg-bg px-2 text-xs font-semibold text-text-2 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            Resolved
          </button>
          <button type="button" onClick={onException} className="min-h-10 rounded-[8px] border border-border bg-bg px-2 text-xs font-semibold text-text-2 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            Exception
          </button>
          <button type="button" onClick={() => onCorrect("removed")} className="min-h-10 rounded-[8px] border border-status-red bg-bg px-2 text-xs font-semibold text-status-red hover:bg-status-red-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-red">
            Removed
          </button>
        </div>
      ) : (
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="h-9 rounded-[8px] border border-border bg-bg px-3 text-xs font-semibold text-text-2 hover:bg-surface">
            Cancel
          </button>
          <button type="button" onClick={() => onCorrect(step)} className="h-9 rounded-[8px] bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover">
            Confirm correction
          </button>
        </div>
      )}

      {step === "outcome" && (
        <button type="button" onClick={onCancel} className="mt-3 text-xs font-semibold text-text-muted hover:text-text">
          Cancel
        </button>
      )}
    </section>
  );
}

function TimerCard({ timerEndsAt, messageTouchedAt }: { timerEndsAt: string; messageTouchedAt?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, []);
  const end = new Date(timerEndsAt).getTime();
  const difference = end - now;
  const graceEnd = graceWindowEndsAt(timerEndsAt, messageTouchedAt);
  const graceRemaining = graceEnd ? new Date(graceEnd).getTime() - now : 0;
  const inGrace = difference <= 0 && graceRemaining > 0;
  return (
    <div className={`rounded-[10px] p-4 ${difference <= 0 && !inGrace ? "bg-status-red-bg" : "bg-status-amber-bg"}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">{inGrace ? "Finishing action" : difference <= 0 ? "Overdue" : "Time remaining"}</p>
      <p className={`mt-1 font-mono text-2xl font-semibold ${difference <= 0 && !inGrace ? "text-status-red" : "text-status-amber"}`}>
        {inGrace ? formatCountdown(graceRemaining) : difference <= 0 ? `+${formatCountdown(Math.abs(difference))}` : formatCountdown(difference)}
      </p>
      {inGrace && <p className="mt-1 text-xs text-text-muted">Alert delayed for the 10-second message grace period.</p>}
    </div>
  );
}
