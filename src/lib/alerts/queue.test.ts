import { describe, expect, it } from "vitest";

import type { AlertCandidate } from "./evaluate";
import {
  addDisplayAlerts,
  dismissAlert,
  toDisplayAlerts,
  type AlertState,
} from "./queue";

describe("alert display queue", () => {
  it("shows no more than three alerts and promotes queued alerts", () => {
    const initial: AlertState = { active: [], queued: [] };
    const withFive = addDisplayAlerts(
      initial,
      Array.from({ length: 5 }, (_, index) => ({
        id: `alert-${index + 1}`,
        message: `Alert ${index + 1}`,
        studentId: `student-${index + 1}`,
      })),
    );

    expect(withFive.active.map((alert) => alert.id)).toEqual([
      "alert-1",
      "alert-2",
      "alert-3",
    ]);
    expect(withFive.queued).toHaveLength(2);

    const promoted = dismissAlert(withFive, "alert-2");
    expect(promoted.active.map((alert) => alert.id)).toEqual([
      "alert-1",
      "alert-3",
      "alert-4",
    ]);
    expect(promoted.queued.map((alert) => alert.id)).toEqual(["alert-5"]);
  });

  it("groups simultaneous admit-due manager alerts", () => {
    const candidates = [
      candidate("one", "student-one"),
      candidate("two", "student-two"),
      {
        ...candidate("prompt", "student-three"),
        kind: "prompt1_ready" as const,
        message: "Prompt 1 ready",
      },
    ];

    const display = toDisplayAlerts(candidates);
    expect(display).toHaveLength(2);
    expect(display).toContainEqual(
      expect.objectContaining({ message: "2 students ready to admit back" }),
    );
  });
});

function candidate(id: string, studentId: string): AlertCandidate {
  return {
    id,
    kind: "admit_due",
    message: "ready",
    studentId,
  };
}
