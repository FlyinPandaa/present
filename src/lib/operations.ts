import type { SessionEvent, Student } from "./store/model";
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

export function formatRemovalLogLine(
  student: Student,
  events: readonly SessionEvent[] = [],
): string {
  const removedAt = student.removedAt
    ? formatEasternTime(student.removedAt)
    : "Unknown time ET";
  const eventTime = (type: string, fallback?: string) => {
    const event = events.find((candidate) => candidate.type === type);
    return event ? formatEasternTime(event.at) : fallback ?? "Not recorded";
  };
  const returnTime = eventTime("return_message_sent", eventTime("admitted"));

  return [
    `Removal report — ${student.displayName}`,
    `Reason: ${student.statuses.map(statusLabel).join(", ")}`,
    "Reminder: Take and paste a screenshot of the student's camera situation.",
    `1st check-in: ${eventTime("prompt1_sent")}`,
    `2nd check-in: ${eventTime("prompt2_sent")}`,
    `Moved to waiting room: ${eventTime("moved_to_wr")}`,
    `Return/final reminder: ${returnTime}`,
    `Removed: ${removedAt}`,
  ].join("\n");
}

export function formatEasternTime(value: Date | string | number): string {
  return `${new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value))} ET`;
}
