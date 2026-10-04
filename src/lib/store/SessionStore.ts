import type {
  Session,
  SessionSettings,
  Student,
  StudentStatus,
} from "./model";
import type {
  TransitionResult,
  WorkflowAction,
} from "../workflow/machine";

export type StartSessionInput = {
  meetingId: string;
  date: string;
  startedAt?: string;
  rosterNames?: string[];
  settings?: Partial<SessionSettings>;
};

export type AddStudentInput = {
  displayName: string;
  parsedName: string;
  normalizedName: string;
  statuses: StudentStatus[];
  templateStatus?: StudentStatus;
  createdAt?: string;
};

export type RenameStudentInput = Pick<
  Student,
  "displayName" | "parsedName" | "normalizedName"
>;

/**
 * Persistence boundary for a Present session.
 *
 * Methods describe user actions instead of exposing arbitrary field setters,
 * so a later Supabase implementation can preserve the same UI contract.
 */
export interface SessionStore {
  startSession(input: StartSessionInput): Session;
  addStudent(
    sessionId: string,
    input: AddStudentInput,
  ): { session: Session; student: Student };
  renameStudent(
    sessionId: string,
    studentId: string,
    input: RenameStudentInput,
  ): Session;
  applyAction(
    sessionId: string,
    studentId: string,
    action: WorkflowAction,
    at?: string,
  ): { session: Session; transition: TransitionResult };
  applyActions(
    sessionId: string,
    studentIds: string[],
    action: WorkflowAction,
    at?: string,
  ): {
    session: Session;
    transitions: Array<{ studentId: string; transition: TransitionResult }>;
  };
  markAlertsFired(sessionId: string, alertIds: string[]): Session;
  loadSession(sessionId: string): Session | null;
  loadCurrentSession(): Session | null;
  updateSettings(
    sessionId: string,
    settings: Partial<SessionSettings>,
  ): Session;
  endSession(
    sessionId: string,
    endedAt: string,
    reason: "manual" | "auto",
  ): Session;
  reopenSession(sessionId: string, reopenedAt: string): Session;
  deleteSession(sessionId: string): void;
  clearExpiredSessions(now?: Date): string[];
  leaveCurrentSession(): void;
}
