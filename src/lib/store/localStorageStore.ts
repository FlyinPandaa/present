import type {
  AddStudentInput,
  RenameStudentInput,
  SessionStore,
  StartSessionInput,
} from "./SessionStore";
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_SESSION_SETTINGS,
  type Session,
} from "./model";
import {
  applyWorkflowAction,
  type WorkflowAction,
} from "../workflow/machine";
import {
  getSessionAutoEndAt,
  SESSION_AUTO_END_MS,
  SESSION_REOPEN_EXTENSION_MS,
} from "../time";

const SESSION_KEY_PREFIX = "present:session:";
const CURRENT_SESSION_KEY = "present:current";

export type StorageAdapter = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem" | "key" | "length"
>;

const ENDED_SESSION_RETENTION_MS = 10 * 60 * 1000;

export class SessionDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SessionDataError";
  }
}

export class LocalStorageStore implements SessionStore {
  constructor(private readonly providedStorage?: StorageAdapter) {}

  startSession(input: StartSessionInput): Session {
    const meetingId = input.meetingId.trim();

    if (!meetingId) {
      throw new SessionDataError("A Zoom Meeting ID is required.");
    }

    const id = `${meetingId}_${input.date}`;
    const existing = this.loadSession(id);

    if (existing) {
      this.storage.setItem(CURRENT_SESSION_KEY, existing.id);
      return existing;
    }

    const startedAt = input.startedAt ?? new Date().toISOString();
    const session: Session = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      id,
      meetingId,
      date: input.date,
      startedAt,
      autoEndAt: new Date(
        new Date(startedAt).getTime() + SESSION_AUTO_END_MS,
      ).toISOString(),
      settings: { ...DEFAULT_SESSION_SETTINGS, ...input.settings },
      rosterNames: [...(input.rosterNames ?? [])],
      students: [],
      events: [
        {
          id: createId(),
          type: "session_started",
          at: startedAt,
        },
      ],
      firedAlerts: [],
    };

    this.writeSession(session);
    this.storage.setItem(CURRENT_SESSION_KEY, session.id);
    return session;
  }

  addStudent(
    sessionId: string,
    input: AddStudentInput,
  ): { session: Session; student: Session["students"][number] } {
    const createdAt = input.createdAt ?? new Date().toISOString();
    const student: Session["students"][number] = {
      id: createId(),
      displayName: input.displayName,
      parsedName: input.parsedName,
      normalizedName: input.normalizedName,
      statuses: [...input.statuses],
      templateStatus: input.templateStatus ?? input.statuses[0],
      stage: "flagged",
      flagCount: 1,
      createdAt,
    };

    const session = this.updateSession(sessionId, (current) => ({
      ...current,
      students: [...current.students, student],
      events: [
        ...current.events,
        {
          id: createId(),
          studentId: student.id,
          type: "student_flagged",
          at: createdAt,
          data: { statuses: student.statuses },
        },
      ],
    }));

    return { session, student };
  }

  renameStudent(
    sessionId: string,
    studentId: string,
    input: RenameStudentInput,
  ): Session {
    return this.updateSession(sessionId, (session) => {
      const student = session.students.find((candidate) => candidate.id === studentId);
      if (!student) {
        throw new SessionDataError(`Student "${studentId}" was not found.`);
      }

      return {
        ...session,
        students: session.students.map((candidate) =>
          candidate.id === studentId ? { ...candidate, ...input } : candidate,
        ),
        events: [
          ...session.events,
          {
            id: createId(),
            studentId,
            type: "student_renamed",
            at: new Date().toISOString(),
            data: { from: student.displayName, to: input.displayName },
          },
        ],
      };
    });
  }

  applyAction(
    sessionId: string,
    studentId: string,
    action: WorkflowAction,
    at = new Date().toISOString(),
  ): {
    session: Session;
    transition: ReturnType<typeof applyWorkflowAction>;
  } {
    const current = this.loadSession(sessionId);
    if (!current) {
      throw new SessionDataError(`Session "${sessionId}" was not found.`);
    }
    const student = current.students.find((candidate) => candidate.id === studentId);
    if (!student) {
      throw new SessionDataError(`Student "${studentId}" was not found.`);
    }

    const transition = applyWorkflowAction(
      student,
      action,
      current.settings,
      at,
    );
    if (transition.kind !== "applied") {
      return { session: current, transition };
    }

    const session: Session = {
      ...current,
      students: current.students.map((candidate) =>
        candidate.id === studentId ? transition.student : candidate,
      ),
      firedAlerts:
        action.type === "correct_stage"
          ? current.firedAlerts.filter(
              (alertId) =>
                !alertId.startsWith(`${studentId}:${student.flagCount}:`),
            )
          : current.firedAlerts,
      events: [
        ...current.events,
        {
          id: createId(),
          studentId,
          type: transition.event?.type ?? action.type,
          at,
          data: transition.event?.data,
        },
      ],
    };
    this.writeSession(session);
    return { session, transition };
  }

  applyActions(
    sessionId: string,
    studentIds: string[],
    action: WorkflowAction,
    at = new Date().toISOString(),
  ): {
    session: Session;
    transitions: Array<{
      studentId: string;
      transition: ReturnType<typeof applyWorkflowAction>;
    }>;
  } {
    const current = this.loadSession(sessionId);
    if (!current) {
      throw new SessionDataError(`Session "${sessionId}" was not found.`);
    }

    const uniqueIds = [...new Set(studentIds)];
    const missingId = uniqueIds.find(
      (studentId) =>
        !current.students.some((student) => student.id === studentId),
    );
    if (missingId) {
      throw new SessionDataError(`Student "${missingId}" was not found.`);
    }

    const transitions = uniqueIds.map((studentId) => {
      const student = current.students.find(
        (candidate) => candidate.id === studentId,
      )!;
      return {
        studentId,
        transition: applyWorkflowAction(
          student,
          action,
          current.settings,
          at,
        ),
      };
    });
    const applied = transitions.filter(
      ({ transition }) => transition.kind === "applied",
    );
    if (applied.length === 0) return { session: current, transitions };

    const updates = new Map(
      applied.map(({ studentId, transition }) => [
        studentId,
        transition.student,
      ]),
    );
    const session: Session = {
      ...current,
      students: current.students.map(
        (student) => updates.get(student.id) ?? student,
      ),
      events: [
        ...current.events,
        ...applied.map(({ studentId, transition }) => ({
          id: createId(),
          studentId,
          type: transition.event?.type ?? action.type,
          at,
          data: transition.event?.data,
        })),
      ],
    };
    this.writeSession(session);
    return { session, transitions };
  }

  markAlertsFired(sessionId: string, alertIds: string[]): Session {
    return this.updateSession(sessionId, (session) => ({
      ...session,
      firedAlerts: [...new Set([...session.firedAlerts, ...alertIds])],
    }));
  }

  loadSession(sessionId: string): Session | null {
    const serialized = this.storage.getItem(this.sessionKey(sessionId));

    if (serialized === null) {
      return null;
    }

    let value: unknown;

    try {
      value = JSON.parse(serialized);
    } catch {
      throw new SessionDataError(`Session "${sessionId}" is not valid JSON.`);
    }

    return this.migrateSession(value);
  }

  loadCurrentSession(): Session | null {
    const sessionId = this.storage.getItem(CURRENT_SESSION_KEY);
    return sessionId ? this.loadSession(sessionId) : null;
  }

  updateSettings(
    sessionId: string,
    settings: Partial<Session["settings"]>,
  ): Session {
    return this.updateSession(sessionId, (session) => ({
      ...session,
      settings: { ...session.settings, ...settings },
    }));
  }

  endSession(
    sessionId: string,
    endedAt: string,
    reason: "manual" | "auto",
  ): Session {
    return this.updateSession(sessionId, (session) => {
      if (session.endedAt) {
        return session;
      }

      return {
        ...session,
        endedAt,
        endReason: reason,
        events: [
          ...session.events,
          {
            id: createId(),
            type: "session_ended",
            at: endedAt,
            data: { reason },
          },
        ],
      };
    });
  }

  reopenSession(sessionId: string, reopenedAt: string): Session {
    return this.updateSession(sessionId, (session) => {
      if (!session.endedAt) {
        return session;
      }

      const activeSession = { ...session };
      delete activeSession.endedAt;
      delete activeSession.endReason;

      const extendedAutoEndAt = new Date(
        new Date(getSessionAutoEndAt(session)).getTime() +
          SESSION_REOPEN_EXTENSION_MS,
      ).toISOString();

      return {
        ...activeSession,
        autoEndAt: extendedAutoEndAt,
        events: [
          ...session.events,
          {
            id: createId(),
            type: "session_reopened",
            at: reopenedAt,
            data: { autoEndAt: extendedAutoEndAt },
          },
        ],
      };
    });
  }

  deleteSession(sessionId: string): void {
    this.storage.removeItem(this.sessionKey(sessionId));

    if (this.storage.getItem(CURRENT_SESSION_KEY) === sessionId) {
      this.storage.removeItem(CURRENT_SESSION_KEY);
    }
  }

  clearExpiredSessions(now = new Date()): string[] {
    const expiredIds: string[] = [];
    const sessionIds: string[] = [];

    for (let index = 0; index < this.storage.length; index += 1) {
      const key = this.storage.key(index);
      if (key?.startsWith(SESSION_KEY_PREFIX)) {
        sessionIds.push(key.slice(SESSION_KEY_PREFIX.length));
      }
    }

    for (const sessionId of sessionIds) {
      const session = this.loadSession(sessionId);
      if (
        session?.endedAt &&
        now.getTime() - new Date(session.endedAt).getTime() >=
          ENDED_SESSION_RETENTION_MS
      ) {
        this.deleteSession(sessionId);
        expiredIds.push(sessionId);
      }
    }

    return expiredIds;
  }

  leaveCurrentSession(): void {
    this.storage.removeItem(CURRENT_SESSION_KEY);
  }

  private writeSession(session: Session): void {
    this.storage.setItem(this.sessionKey(session.id), JSON.stringify(session));
  }

  private updateSession(
    sessionId: string,
    updater: (session: Session) => Session,
  ): Session {
    const session = this.loadSession(sessionId);

    if (!session) {
      throw new SessionDataError(`Session "${sessionId}" was not found.`);
    }

    const updated = updater(session);
    this.writeSession(updated);
    return updated;
  }

  private migrateSession(value: unknown): Session {
    if (!isRecord(value) || typeof value.schemaVersion !== "number") {
      throw new SessionDataError("Session data is missing a schema version.");
    }

    if (value.schemaVersion !== CURRENT_SCHEMA_VERSION) {
      throw new SessionDataError(
        `Unsupported session schema version: ${value.schemaVersion}.`,
      );
    }

    if (
      typeof value.id !== "string" ||
      typeof value.meetingId !== "string" ||
      typeof value.date !== "string" ||
      typeof value.startedAt !== "string"
    ) {
      throw new SessionDataError("Session data is missing required fields.");
    }

    return {
      ...(value as Session),
      firedAlerts: Array.isArray(value.firedAlerts)
        ? value.firedAlerts.filter(
            (alertId): alertId is string => typeof alertId === "string",
          )
        : [],
    };
  }

  private sessionKey(sessionId: string): string {
    return `${SESSION_KEY_PREFIX}${sessionId}`;
  }

  private get storage(): StorageAdapter {
    if (this.providedStorage) {
      return this.providedStorage;
    }

    if (typeof window === "undefined") {
      throw new SessionDataError(
        "LocalStorageStore can only be used in the browser unless storage is provided.",
      );
    }

    return window.localStorage;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function createId(): string {
  return globalThis.crypto.randomUUID();
}
