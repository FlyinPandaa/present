import type { Stage, Student, StudentStatus } from "./store/model";

export type StudentFilter =
  | "all"
  | "workflow"
  | "waiting_room"
  | "resolved"
  | "cleared"
  | "removed";

export const ACTIVE_STAGES = new Set<Stage>([
  "flagged",
  "prompt1_sent",
  "prompt2_sent",
  "waiting_room",
  "returned",
]);

const STATUS_LABELS: Record<StudentStatus, string> = {
  off_camera: "Off camera",
  out_of_frame: "Out of frame",
  phone: "Calling in from a phone",
  moving_vehicle: "Moving vehicle",
  distracted: "Distracted",
};

const STAGE_LABELS: Record<Stage, string> = {
  flagged: "Flagged",
  prompt1_sent: "Prompt 1 sent",
  prompt2_sent: "Prompt 2 sent",
  waiting_room: "Waiting room",
  returned: "Returned",
  resolved: "Resolved",
  cleared: "Exception",
  removed: "Removed",
};

export function statusLabel(status: StudentStatus): string {
  return STATUS_LABELS[status];
}

export function stageLabel(stage: Stage): string {
  return STAGE_LABELS[stage];
}

export function matchesFilter(student: Student, filter: StudentFilter): boolean {
  switch (filter) {
    case "workflow":
      return ACTIVE_STAGES.has(student.stage);
    case "waiting_room":
      return student.stage === "waiting_room";
    case "resolved":
      return student.stage === "resolved";
    case "cleared":
      return student.stage === "cleared";
    case "removed":
      return student.stage === "removed";
    default:
      return true;
  }
}

export function sortStudentsByUrgency(
  students: readonly Student[],
): Student[] {
  return [...students].sort((left, right) => {
    const leftRank = urgencyRank(left);
    const rightRank = urgencyRank(right);
    if (leftRank !== rightRank) return leftRank - rightRank;

    if (left.timerEndsAt && right.timerEndsAt) {
      return left.timerEndsAt.localeCompare(right.timerEndsAt);
    }

    return left.createdAt.localeCompare(right.createdAt);
  });
}

export function isNewStudent(student: Student, now = Date.now()): boolean {
  return now - new Date(student.createdAt).getTime() < 5 * 60 * 1000;
}

function urgencyRank(student: Student): number {
  if (ACTIVE_STAGES.has(student.stage) && student.timerEndsAt) return 0;
  if (student.stage === "flagged") return 1;
  if (ACTIVE_STAGES.has(student.stage)) return 2;
  return 3;
}
