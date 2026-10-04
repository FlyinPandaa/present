import type { Student } from "./store/model";
import { statusLabel } from "./students";

export function latestWaitingRoomDeadline(
  students: readonly Student[],
): string | undefined {
  const latest = students
    .filter(
      (student) => student.stage === "waiting_room" && student.timerEndsAt,
    )
    .map((student) => student.timerEndsAt!)
    .sort()
    .at(-1);
  return latest;
}

export function formatRemovalLogLine(student: Student): string {
  const removedAt = student.removedAt
    ? formatEasternTime(student.removedAt)
    : "Unknown time ET";
  return `Removed: ${student.displayName} at ${removedAt} — ${student.statuses.map(statusLabel).join(", ")}`;
}

export function formatEasternTime(value: Date | string | number): string {
  return `${new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value))} ET`;
}
