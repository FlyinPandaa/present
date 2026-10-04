"use client";

import { useEffect, useState } from "react";

import type { Student } from "@/lib/store/model";
import {
  isNewStudent,
  matchesFilter,
  sortStudentsByUrgency,
  stageLabel,
  statusLabel,
  type StudentFilter,
} from "@/lib/students";
import { formatCountdown } from "@/lib/time";

type StudentTableProps = {
  students: Student[];
  query: string;
  filter: StudentFilter;
  selectedStudentId: string | null;
  onFilterChange: (filter: StudentFilter) => void;
  onSelect: (studentId: string) => void;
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
  query,
  filter,
  selectedStudentId,
  onFilterChange,
  onSelect,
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
      <div className="mb-3 flex flex-wrap gap-1 rounded-[10px] bg-subtle p-1 sm:w-fit" role="group" aria-label="Student filters">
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
                  ? "bg-bg text-text shadow-sm"
                  : "text-text-muted hover:text-text"
              }`}
            >
              {item.label}{" "}
              <span className="font-mono font-medium text-placeholder">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-[14px] border border-border bg-bg">
        <div className="hidden h-10 grid-cols-[minmax(180px,2fr)_minmax(130px,1.4fr)_120px_minmax(110px,1fr)_70px_110px] items-center gap-3 border-b border-border bg-surface px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted lg:grid">
          <span>Student</span>
          <span>Status</span>
          <span>Stage</span>
          <span>Next</span>
          <span>Timer</span>
          <span className="text-right">Action</span>
        </div>

        {visibleStudents.length === 0 ? (
          <div className="flex min-h-56 items-center justify-center px-6 text-center">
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
              selected={student.id === selectedStudentId}
              onSelect={onSelect}
            />
          ))
        )}
      </div>
    </section>
  );
}

function StudentRow({
  student,
  selected,
  onSelect,
}: {
  student: Student;
  selected: boolean;
  onSelect: (studentId: string) => void;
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
    ? "bg-status-red-bg ring-1 ring-inset ring-status-red/40 hover:bg-status-red-bg motion-safe:animate-pulse"
    : selected
      ? "bg-selected-row"
      : "bg-bg";

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(student.id)}
      className={`grid w-full min-h-[64px] cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-2.5 text-left outline-none last:border-0 hover:bg-surface focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent lg:h-[54px] lg:min-h-0 lg:grid-cols-[minmax(180px,2fr)_minmax(130px,1.4fr)_120px_minmax(110px,1fr)_70px_110px] lg:py-0 ${rowTone}`}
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
          <span className="lg:hidden">
            {" · "}
            {student.statuses.map(statusLabel).join(", ")}
          </span>
        </p>
      </div>
      <p className="hidden truncate text-xs text-text-2 lg:block">
        {student.statuses.map(statusLabel).join(", ")}
      </p>
      <div className="hidden lg:block">
        <StagePill stage={student.stage} />
      </div>
      <p className="hidden text-xs text-text-2 lg:block">{nextStep(student)}</p>
      <div className="hidden lg:block">
        <RowTimer student={student} now={now} />
      </div>
      <div className="flex flex-col items-end gap-1 lg:block">
        <div className="lg:hidden" aria-label="Time remaining">
          <RowTimer student={student} now={now} />
        </div>
        <span className="inline-flex h-8 items-center rounded-[8px] bg-accent px-3 text-xs font-semibold text-white">
          {primaryLabel(student)}
        </span>
      </div>
    </button>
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

function primaryLabel(student: Student): string {
  if (student.stage === "flagged") return "Prompt 1";
  if (student.stage === "prompt1_sent") return "Prompt 2";
  if (student.stage === "prompt2_sent") {
    return student.statuses.includes("moving_vehicle") ? "Remove" : "Move to WR";
  }
  if (student.stage === "waiting_room") return "Admit";
  if (student.stage === "returned") return "Outcome";
  return "View";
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

function StagePill({ stage }: { stage: Student["stage"] }) {
  const tone =
    stage === "resolved"
      ? "bg-status-green-bg text-status-green"
      : stage === "cleared"
        ? "bg-status-blue-bg text-status-blue"
        : stage === "removed"
          ? "bg-status-gray-bg text-status-gray"
          : stage === "waiting_room"
            ? "bg-status-purple-bg text-status-purple"
            : "bg-status-amber-bg text-status-amber";
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
      {stageLabel(stage)}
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
