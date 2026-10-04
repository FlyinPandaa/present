import { describe, expect, it } from "vitest";

import type { Student } from "./store/model";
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
    expect(formatRemovalLogLine(removed)).toBe(
      "Removed: Avery Kim at 2:00 PM ET — Off camera, Distracted",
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
