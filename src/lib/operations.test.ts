import { describe, expect, it } from "vitest";

import type { SessionEvent, Student } from "./store/model";
import {
  formatEasternTime,
  formatRemovalLogLine,
  latestWaitingRoomDeadline,
} from "./operations";

describe("operations panels", () => {
  it("uses the latest waiting-room deadline for the group message", () => {
    expect(
      latestWaitingRoomDeadline([
        student({ id: "one", timerEndsAt: "2026-10-01T18:02:00.000Z" }),
        student({ id: "two", timerEndsAt: "2026-10-01T18:04:00.000Z" }),
        student({ id: "done", stage: "resolved", timerEndsAt: undefined }),
      ]),
    ).toBe("2026-10-01T18:04:00.000Z");
  });

  it("formats removal lines in Eastern Time", () => {
    const removed = student({
      displayName: "Avery Kim",
      statuses: ["off_camera", "distracted"],
      stage: "removed",
      removedAt: "2026-10-01T18:00:00.000Z",
    });
    expect(formatEasternTime(removed.removedAt!)).toBe("2:00 PM ET");
    const events: SessionEvent[] = [
      { id: "one", studentId: removed.id, type: "prompt1_sent", at: "2026-10-01T17:45:00.000Z" },
      { id: "two", studentId: removed.id, type: "prompt2_sent", at: "2026-10-01T17:48:00.000Z" },
      { id: "three", studentId: removed.id, type: "moved_to_wr", at: "2026-10-01T17:51:00.000Z" },
      { id: "four", studentId: removed.id, type: "return_message_sent", at: "2026-10-01T17:55:00.000Z" },
    ];
    expect(formatRemovalLogLine(removed, events)).toBe(
      "Removal report — Avery Kim\nReason: Off camera, Distracted\nReminder: Take and paste a screenshot of the student's camera situation.\n1st check-in: 1:45 PM ET\n2nd check-in: 1:48 PM ET\nMoved to waiting room: 1:51 PM ET\nReturn/final reminder: 1:55 PM ET\nRemoved: 2:00 PM ET",
    );
  });
});

function student(overrides: Partial<Student>): Student {
  return {
    id: "student-avery",
    displayName: "Avery Kim",
    parsedName: "Avery",
    normalizedName: "avery kim",
    statuses: ["off_camera"],
    stage: "waiting_room",
    flagCount: 1,
    createdAt: "2026-10-01T18:00:00.000Z",
    ...overrides,
  };
}
