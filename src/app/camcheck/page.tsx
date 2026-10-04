"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { EndSessionDialog } from "@/components/EndSessionDialog";
import { AlertCenter } from "@/components/AlertCenter";
import { Header } from "@/components/Header";
import { QuickAdd } from "@/components/QuickAdd";
import { SessionOperations } from "@/components/SessionOperations";
import { SettingsDialog } from "@/components/SettingsDialog";
import { StudentDetailPanel } from "@/components/StudentDetailPanel";
import { StudentTable } from "@/components/StudentTable";
import { downloadSessionWorkbook } from "@/lib/export/xlsx";
import { playSoftPing } from "@/lib/alerts/sound";
import { findExactNameMatch, normalizeName, parsePreferredName } from "@/lib/names";
import { LocalStorageStore } from "@/lib/store/localStorageStore";
import type {
  Session,
  SessionSettings,
  StudentStatus,
} from "@/lib/store/model";
import type { StudentFilter } from "@/lib/students";
import type { WorkflowAction } from "@/lib/workflow/machine";
import { useSingleTabGuard } from "@/lib/tabs/useSingleTabGuard";
import {
  ENDED_SESSION_RETENTION_MS,
  formatCountdown,
  getSessionAutoEndAt,
} from "@/lib/time";

export default function CamCheckPage() {
  const router = useRouter();
  const store = useMemo(() => new LocalStorageStore(), []);
  const tabMode = useSingleTabGuard();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StudentFilter>("workflow");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const [ending, setEnding] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundError, setSoundError] = useState<string | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const [messageTouchedAt, setMessageTouchedAt] = useState<Record<string, string>>({});

  useEffect(() => {
    return () => {
      if (audioContextRef.current) void audioContextRef.current.close();
    };
  }, []);

  const handleSoundToggle = useCallback(async () => {
    try {
      if (soundEnabled) {
        await audioContextRef.current?.suspend();
        setSoundEnabled(false);
        setSoundError(null);
        return;
      }

      const audioContext = audioContextRef.current ?? new AudioContext();
      audioContextRef.current = audioContext;
      await audioContext.resume();
      playSoftPing(audioContext);
      setSoundEnabled(true);
      setSoundError(null);
    } catch {
      setSoundError(
        "Sound could not be changed. Check this browser's audio permissions.",
      );
    }
  }, [soundEnabled]);

  const playAlertSound = useCallback(() => {
    const audioContext = audioContextRef.current;
    if (soundEnabled && audioContext?.state === "running") {
      playSoftPing(audioContext);
    }
  }, [soundEnabled]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === "present:current" ||
        event.key?.startsWith("present:session:")
      ) {
        const updated = store.loadCurrentSession();
        if (updated) setSession(updated);
        else router.replace("/");
      }
    };

    window.addEventListener("storage", handleStorage);
    const loadId = window.setTimeout(() => {
      store.clearExpiredSessions();
      const current = store.loadCurrentSession();
      if (!current) {
        router.replace("/");
        return;
      }
      setSession(current);
      setLoading(false);
    }, 0);

    return () => {
      window.clearTimeout(loadId);
      window.removeEventListener("storage", handleStorage);
    };
  }, [router, store]);

  useEffect(() => {
    if (!session || session.endedAt || tabMode !== "owner") return;
    const remaining =
      new Date(getSessionAutoEndAt(session)).getTime() - Date.now();
    const autoEndId = window.setTimeout(() => {
      const ended = store.endSession(
        session.id,
        new Date().toISOString(),
        "auto",
      );
      setSession(ended);
      void downloadSessionWorkbook(ended).catch(() => {
        setExportError(
          "The session ended, but the Excel file could not be downloaded.",
        );
      });
    }, Math.max(0, remaining));
    return () => window.clearTimeout(autoEndId);
  }, [session, store, tabMode]);

  useEffect(() => {
    if (!session?.endedAt || tabMode !== "owner") return;
    const remaining =
      new Date(session.endedAt).getTime() +
      ENDED_SESSION_RETENTION_MS -
      Date.now();
    const cleanupId = window.setTimeout(() => {
      store.deleteSession(session.id);
      router.replace("/");
    }, Math.max(0, remaining));
    return () => window.clearTimeout(cleanupId);
  }, [router, session, store, tabMode]);

  if (loading || !session) {
    return (
      <main id="main-content" tabIndex={-1} className="flex min-h-screen items-center justify-center bg-bg text-sm text-text-muted">
        Loading session…
      </main>
    );
  }

  const readOnly = tabMode !== "owner" || Boolean(session.endedAt);
  const selectedStudent =
    session.students.find((student) => student.id === selectedStudentId) ?? null;

  const handleSaveSettings = (settings: SessionSettings) => {
    setSession(store.updateSettings(session.id, settings));
    setSettingsOpen(false);
  };

  const handleAddStudent = (input: {
    displayName: string;
    parsedName: string;
    normalizedName: string;
    statuses: StudentStatus[];
  }) => {
    const added = store.addStudent(session.id, input);
    setSession(added.session);
    setSelectedStudentId(added.student.id);
    setFilter("workflow");
  };

  const handleRenameStudent = (
    studentId: string,
    displayName: string,
  ): string | null => {
    const trimmedName = displayName.trim();
    if (!trimmedName) return "Enter a student name.";

    const duplicate = findExactNameMatch(
      session.students.filter((student) => student.id !== studentId),
      trimmedName,
    );
    if (duplicate) return `That name already belongs to ${duplicate.displayName}.`;

    setSession(
      store.renameStudent(session.id, studentId, {
        displayName: trimmedName,
        parsedName: parsePreferredName(trimmedName),
        normalizedName: normalizeName(trimmedName),
      }),
    );
    return null;
  };

  const handleEndSession = async () => {
    setEnding(true);
    setExportError(null);
    const ended = store.endSession(
      session.id,
      new Date().toISOString(),
      "manual",
    );
    setSession(ended);
    setEndDialogOpen(false);

    try {
      await downloadSessionWorkbook(ended);
    } catch {
      setExportError(
        "The session ended, but the Excel file could not be downloaded.",
      );
    } finally {
      setEnding(false);
    }
  };

  const handleWorkflowAction = (
    studentId: string,
    action: WorkflowAction,
  ): string | null => {
    const result = store.applyAction(session.id, studentId, action);
    setSession(result.session);
    if (result.transition.kind === "denied") {
      return result.transition.reason ?? "That action is not available right now.";
    }
    if (action.type === "reflag") setFilter("workflow");
    return null;
  };

  const handleBulkWorkflowAction = (
    studentIds: string[],
    action: WorkflowAction,
  ): string | null => {
    const result = store.applyActions(session.id, studentIds, action);
    setSession(result.session);
    const denied = result.transitions.find(
      ({ transition }) => transition.kind === "denied",
    );
    return denied?.transition.reason ?? null;
  };

  const handleReopen = () => {
    setSession(store.reopenSession(session.id, new Date().toISOString()));
    setExportError(null);
  };

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-bg text-text">
      <Header
        meetingId={session.meetingId}
        date={session.date}
        practiceMode={session.settings.practiceMode}
        readOnly={readOnly}
        soundEnabled={soundEnabled}
        onSoundToggle={() => void handleSoundToggle()}
        onSettings={() => setSettingsOpen(true)}
        onEndSession={() => setEndDialogOpen(true)}
      />

      {soundError && (
        <div className="border-b border-status-red bg-status-red-bg px-5 py-2 text-center text-xs font-semibold text-status-red" role="alert">
          {soundError}
        </div>
      )}

      {tabMode === "readonly" && (
        <div className="border-b border-status-amber bg-status-amber-bg px-5 py-3 text-center text-sm font-semibold text-status-amber" role="status">
          Present is open in another tab. This tab is read-only and will stay
          in sync.
        </div>
      )}

      {session.endedAt && (
        <EndedSessionBanner
          endedAt={session.endedAt}
          canReopen={tabMode === "owner"}
          onReopen={handleReopen}
        />
      )}

      {exportError && (
        <div className="border-b border-status-red bg-status-red-bg px-5 py-3 text-center text-sm font-semibold text-status-red" role="alert">
          {exportError}
        </div>
      )}

      {!readOnly && (
        <AlertCenter
          session={session}
          messageTouchedAt={messageTouchedAt}
          soundEnabled={soundEnabled}
          onAlertsFired={(alertIds) =>
            setSession(store.markAlertsFired(session.id, alertIds))
          }
          onPlaySound={playAlertSound}
          onViewStudent={(studentId) => {
            setQuery("");
            const student = session.students.find(
              (candidate) => candidate.id === studentId,
            );
            setFilter(
              student?.stage === "removed"
                ? "removed"
                : student?.stage === "resolved"
                  ? "resolved"
                  : student?.stage === "cleared"
                    ? "cleared"
                    : "workflow",
            );
            setSelectedStudentId(studentId);
          }}
        />
      )}

      <QuickAdd
        query={query}
        students={session.students}
        rosterNames={session.rosterNames}
        readOnly={readOnly}
        onQueryChange={setQuery}
        onSelectStudent={setSelectedStudentId}
        onAddStudent={handleAddStudent}
      />

      <div className="border-b border-border bg-bg px-5 py-2.5 text-center text-xs text-text-muted">
        Keep Present in its own window beside Zoom so alerts arrive on time.
      </div>

      <section className="mx-auto grid max-w-[1440px] gap-5 px-5 py-5 xl:grid-cols-[minmax(0,1fr)_420px] lg:px-8">
        <StudentTable
          students={session.students}
          query={query}
          filter={filter}
          selectedStudentId={selectedStudentId}
          onFilterChange={setFilter}
          onSelect={setSelectedStudentId}
        />
        <StudentDetailPanel
          key={selectedStudent?.id ?? "empty"}
          student={selectedStudent}
          students={session.students}
          settings={session.settings}
          readOnly={readOnly}
          messageTouchedAt={selectedStudent ? messageTouchedAt[selectedStudent.id] : undefined}
          onRename={handleRenameStudent}
          onAction={handleWorkflowAction}
          onMessageInteraction={(studentId) =>
            setMessageTouchedAt((current) => ({
              ...current,
              [studentId]: new Date().toISOString(),
            }))
          }
        />
        <div className="min-w-0 xl:col-span-2">
          <SessionOperations
            students={session.students}
            readOnly={readOnly}
            onAction={handleWorkflowAction}
            onBulkAction={handleBulkWorkflowAction}
            onWaitingMessageInteraction={(studentIds) => {
              const touchedAt = new Date().toISOString();
              setMessageTouchedAt((current) => ({
                ...current,
                ...Object.fromEntries(
                  studentIds.map((studentId) => [studentId, touchedAt]),
                ),
              }));
            }}
          />
        </div>
      </section>

      {settingsOpen && !readOnly && (
        <SettingsDialog
          settings={session.settings}
          onClose={() => setSettingsOpen(false)}
          onSave={handleSaveSettings}
        />
      )}
      {endDialogOpen && !readOnly && (
        <EndSessionDialog
          meetingId={session.meetingId}
          busy={ending}
          onCancel={() => setEndDialogOpen(false)}
          onConfirm={() => void handleEndSession()}
        />
      )}
    </main>
  );
}

function EndedSessionBanner({
  endedAt,
  canReopen,
  onReopen,
}: {
  endedAt: string;
  canReopen: boolean;
  onReopen: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const remaining =
    new Date(endedAt).getTime() + ENDED_SESSION_RETENTION_MS - now;

  return (
    <div role="status" aria-live="polite" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-b border-status-blue bg-status-blue-bg px-5 py-3 text-sm text-status-blue">
      <span className="font-semibold">
        Session ended. Data clears in {formatCountdown(remaining)}.
      </span>
      {canReopen && (
        <button
          type="button"
          onClick={onReopen}
          className="rounded-[8px] border border-current px-3 py-1.5 font-semibold hover:bg-bg/50"
        >
          Reopen
        </button>
      )}
    </div>
  );
}
