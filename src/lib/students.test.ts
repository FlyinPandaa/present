import { describe, expect, it } from "vitest";

import type { Student } from "./store/model";
import { isNewStudent, matchesFilter, sortStudentsByUrgency } from "./students";

function student(overrides: Partial<Student>): Student {
  return {
    id: crypto.randomUUID(),
    displayName: "Jordan Lee",
    parsedName: "Jordan",
    normalizedName: "jordan lee",
    statuses: ["off_camera"],
    stage: "flagged",
    flagCount: 1,
    createdAt: "2026-10-01T01:00:00.000Z",
    ...overrides,
  };
}

describe("student list behavior", () => {
  it("sorts timed active students, then newly flagged, then completed", () => {
    const resolved = student({ id: "resolved", stage: "resolved" });
    const flagged = student({ id: "flagged" });
    const timed = student({
      id: "timed",
      stage: "prompt1_sent",
      timerEndsAt: "2026-10-01T01:03:00.000Z",
    });
    expect(sortStudentsByUrgency([resolved, flagged, timed]).map(({ id }) => id)).toEqual([
      "timed",
      "flagged",
      "resolved",
    ]);
  });

  it("applies workflow and outcome filters", () => {
    expect(matchesFilter(student({ stage: "flagged" }), "workflow")).toBe(true);
    expect(matchesFilter(student({ stage: "resolved" }), "resolved")).toBe(true);
    expect(matchesFilter(student({ stage: "resolved" }), "cleared")).toBe(false);
    expect(matchesFilter(student({ stage: "cleared" }), "cleared")).toBe(true);
    expect(matchesFilter(student({ stage: "removed" }), "workflow")).toBe(false);
  });

  it("shows New for five minutes", () => {
    const created = student({ createdAt: "2026-10-01T01:00:00.000Z" });
    expect(isNewStudent(created, Date.parse("2026-10-01T01:04:59.000Z"))).toBe(true);
    expect(isNewStudent(created, Date.parse("2026-10-01T01:05:00.000Z"))).toBe(false);
  });
});
