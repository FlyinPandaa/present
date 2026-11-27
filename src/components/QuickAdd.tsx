"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  findExactNameMatch,
  findNearNameMatch,
  normalizeName,
  parsePreferredName,
} from "@/lib/names";
import {
  STATUS_OPTIONS,
  type Student,
  type StudentStatus,
} from "@/lib/store/model";

type QuickAddProps = {
  query: string;
  students: Student[];
  rosterNames: string[];
  readOnly: boolean;
  onQueryChange: (query: string) => void;
  onSelectStudent: (studentId: string) => void;
  onAddStudent: (input: {
    displayName: string;
    parsedName: string;
    normalizedName: string;
    statuses: StudentStatus[];
  }) => void;
};

export function QuickAdd({
  query,
  students,
  rosterNames,
  readOnly,
  onQueryChange,
  onSelectStudent,
  onAddStudent,
}: QuickAddProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [choosingStatuses, setChoosingStatuses] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<StudentStatus | null>(null);
  const [nearMatchId, setNearMatchId] = useState<string | null>(null);
  const [nearMatchApproved, setNearMatchApproved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if (event.key === "/" && !isTyping) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const suggestions = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("en-US");
    if (!needle || choosingStatuses) return [];

    return rosterNames
      .filter((name) => name.toLocaleLowerCase("en-US").includes(needle))
      .filter((name) => !findExactNameMatch(students, name))
      .slice(0, 5);
  }, [choosingStatuses, query, rosterNames, students]);

  const nearMatch = students.find((student) => student.id === nearMatchId);

  const resetAdd = () => {
    setChoosingStatuses(false);
    setSelectedStatus(null);
    setNearMatchId(null);
    setNearMatchApproved(false);
    setError(null);
  };

  const toggleStatus = (status: StudentStatus) => {
    if (readOnly || !query.trim()) return;
    setChoosingStatuses(true);
    setError(null);
    setSelectedStatus(status);
  };

  const openExisting = (studentId: string) => {
    onSelectStudent(studentId);
    onQueryChange("");
    resetAdd();
  };

  const beginAdd = () => {
    const name = query.trim();
    if (!name || readOnly) return;

    const exact = findExactNameMatch(students, name);
    if (exact) {
      openExisting(exact.id);
      return;
    }

    const near = findNearNameMatch(students, name);
    if (near && !nearMatchApproved) {
      setNearMatchId(near.id);
      return;
    }

    setChoosingStatuses(true);
    setError(null);
  };

  const confirmAdd = () => {
    const name = query.trim();
    if (!name || !selectedStatus) {
      setError("Choose one reason before adding the student.");
      return;
    }

    const exact = findExactNameMatch(students, name);
    if (exact) {
      openExisting(exact.id);
      return;
    }
    const near = findNearNameMatch(students, name);
    if (near && !nearMatchApproved) {
      setNearMatchId(near.id);
      return;
    }

    onAddStudent({
      displayName: name,
      parsedName: parsePreferredName(name),
      normalizedName: normalizeName(name),
      statuses: [selectedStatus],
    });
    onQueryChange("");
    resetAdd();
    inputRef.current?.focus();
  };

  return (
    <section className="relative z-20 border-b border-border bg-surface px-5 py-3 lg:px-8">
      <div className="mx-auto flex max-w-[860px] flex-col items-center gap-2">
        <label htmlFor="quick-add" className="text-sm font-semibold text-text-2">
          Search or add a student
        </label>
        <div className="relative w-full max-w-[760px]">
          <div className="flex h-11 items-center gap-3 rounded-[14px] border border-border-strong bg-bg px-4 focus-within:border-accent focus-within:ring-4 focus-within:ring-accent-tint">
            <span className="text-xl text-accent" aria-hidden="true">
              ⌕
            </span>
            <input
              ref={inputRef}
              id="quick-add"
              value={query}
              onChange={(event) => {
                onQueryChange(event.target.value);
                resetAdd();
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  resetAdd();
                  return;
                }
                const status = STATUS_OPTIONS.find(({ key }) => key === event.key);
                if (status && !readOnly) {
                  event.preventDefault();
                  toggleStatus(status.value);
                  return;
                }
                if (event.key === "Enter") {
                  event.preventDefault();
                  if (choosingStatuses) confirmAdd();
                  else beginAdd();
                }
              }}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-base text-text outline-none placeholder:text-placeholder focus-visible:outline-none"
              placeholder={
                readOnly
                  ? "Search students in this read-only tab"
                  : "Type a name to search or add a student…"
              }
            />
            <kbd className="rounded-[6px] bg-subtle px-2 py-1 font-mono text-xs text-text-muted">
              /
            </kbd>
          </div>

          {suggestions.length > 0 && (
            <div className="absolute inset-x-0 top-12 overflow-hidden rounded-[10px] border border-border bg-bg shadow-xl">
              <p className="border-b border-border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                Roster matches
              </p>
              {suggestions.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    onQueryChange(name);
                    inputRef.current?.focus();
                  }}
                  className="block w-full px-3 py-2.5 text-left text-sm font-medium text-text hover:bg-selected-row"
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {STATUS_OPTIONS.map((status) => {
            const selected = selectedStatus === status.value;
            return (
              <button
                key={status.value}
                type="button"
                aria-pressed={selected}
                disabled={readOnly || !query.trim()}
                onClick={() => toggleStatus(status.value)}
                className={`h-8 rounded-full border px-3 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  selected
                    ? "border-accent bg-accent text-white"
                    : "border-border-strong bg-bg text-text-2 hover:border-accent"
                }`}
              >
                <span className={`mr-1.5 font-mono font-semibold ${selected ? "text-white" : "text-accent"}`}>
                  {status.key}
                </span>
                {status.label}
              </button>
            );
          })}
        </div>

        {!readOnly && query.trim() && (
          <button
            type="button"
            onClick={selectedStatus ? confirmAdd : beginAdd}
            className="min-h-9 rounded-[9px] bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover focus-visible:ring-4 focus-visible:ring-accent-tint"
          >
            {selectedStatus ? "Add student" : "Choose reason"}
          </button>
        )}

        <div className="min-h-5 text-center text-xs">
          {error ? (
            <span className="font-medium text-status-red" role="alert">
              {error}
            </span>
          ) : choosingStatuses ? (
            <span className="text-text-muted">
              {selectedStatus ? "Choose Add student to confirm." : "Choose one reason to add the student."}
            </span>
          ) : null}
        </div>
      </div>

      {nearMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/45 p-4 backdrop-blur-[2px]">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="same-person-title"
            className="w-full max-w-md rounded-[16px] border border-border bg-bg p-6 shadow-2xl"
          >
            <h2 id="same-person-title" className="text-xl font-bold text-text">
              Same person?
            </h2>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              “{query.trim()}” looks similar to “{nearMatch.displayName}.”
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setNearMatchId(null);
                  setChoosingStatuses(true);
                  setNearMatchApproved(true);
                }}
                className="h-10 rounded-[9px] border border-border-strong px-4 text-sm font-semibold text-text-2 hover:bg-surface"
              >
                No, add new
              </button>
              <button
                type="button"
                onClick={() => openExisting(nearMatch.id)}
                className="h-10 rounded-[9px] bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover"
              >
                Yes, open existing
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
