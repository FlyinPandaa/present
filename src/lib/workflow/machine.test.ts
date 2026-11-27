import { describe, expect, it } from "vitest";

import { DEFAULT_SESSION_SETTINGS, type Student } from "../store/model";
import { applyWorkflowAction, graceWindowEndsAt } from "./machine";

const at = "2026-10-01T01:00:00.000Z";

function makeStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: "student-1",
    displayName: "Jordan Lee",
    parsedName: "Jordan",
    normalizedName: "jordan lee",
    statuses: ["off_camera"],
    stage: "flagged",
    flagCount: 1,
    createdAt: at,
    ...overrides,
  };
}

function apply(student: Student, action: Parameters<typeof applyWorkflowAction>[1]) {
  return applyWorkflowAction(student, action, DEFAULT_SESSION_SETTINGS, at);
}

describe("workflow machine", () => {
  it("records Prompt 1 and sets its timer", () => {
    const result = apply(makeStudent(), { type: "prompt1_sent" });
    expect(result.kind).toBe("applied");
    expect(result.student.stage).toBe("prompt1_sent");
    expect(result.student.timerEndsAt).toBe("2026-10-01T01:03:00.000Z");
  });

  it("records Prompt 2 only after Prompt 1", () => {
    expect(apply(makeStudent(), { type: "prompt2_sent" }).kind).toBe("denied");
    const result = apply(makeStudent({ stage: "prompt1_sent" }), {
      type: "prompt2_sent",
    });
    expect(result.student.stage).toBe("prompt2_sent");
  });

  it("moves a standard case to waiting and denies that path for a vehicle", () => {
    const ready = makeStudent({ stage: "prompt2_sent" });
    expect(apply(ready, { type: "moved_to_wr" }).student.stage).toBe("waiting_room");
    expect(
      apply(
        { ...ready, statuses: ["moving_vehicle"] },
        { type: "moved_to_wr" },
      ).kind,
    ).toBe("denied");
  });

  it("admits a waiting student, then starts observation when the return message is sent", () => {
    const result = apply(makeStudent({ stage: "waiting_room" }), {
      type: "admitted",
    });
    expect(result.student.stage).toBe("returned");
    expect(result.student.timerEndsAt).toBeUndefined();

    const returned = apply(result.student, { type: "return_message_sent" });
    expect(returned.student.timerEndsAt).toBe("2026-10-01T01:02:00.000Z");
  });

  it("resolves from every active stage and stops timers", () => {
    for (const stage of [
      "flagged",
      "prompt1_sent",
      "prompt2_sent",
      "waiting_room",
      "returned",
    ] as const) {
      const result = apply(
        makeStudent({ stage, timerEndsAt: "2026-10-01T02:00:00.000Z" }),
        { type: "resolve" },
      );
      expect(result.student.stage).toBe("resolved");
      expect(result.student.timerEndsAt).toBeUndefined();
    }
  });

  it("marks an active student cleared without exposing the type in event data", () => {
    const result = apply(makeStudent(), {
      type: "clear",
      clearedType: "two_devices",
      note: "Confirmed two-device setup",
    });
    expect(result.student.stage).toBe("cleared");
    expect(result.student.clearedType).toBe("two_devices");
    expect(result.event?.data).toEqual({
      cleared: true,
      note: "Confirmed two-device setup",
    });
  });

  it("marks an active student as an Exception when no specific reason is needed", () => {
    const result = apply(makeStudent(), { type: "clear" });
    expect(result.student.stage).toBe("cleared");
    expect(result.student.clearedType).toBeUndefined();
  });

  it("removes a standard case only after return", () => {
    expect(apply(makeStudent({ stage: "prompt2_sent" }), { type: "remove" }).kind).toBe(
      "denied",
    );
    expect(apply(makeStudent({ stage: "returned" }), { type: "remove" }).student.stage).toBe(
      "removed",
    );
  });

  it("removes a vehicle after Prompt 2 without waiting room", () => {
    const result = apply(
      makeStudent({ stage: "prompt2_sent", statuses: ["moving_vehicle"] }),
      { type: "remove" },
    );
    expect(result.student.stage).toBe("removed");
    expect(result.student.removedVehicleEarly).toBe(false);
  });

  it("allows immediate safety removal only for an active vehicle case", () => {
    const vehicle = makeStudent({ statuses: ["moving_vehicle"] });
    const removed = apply(vehicle, { type: "remove_now_safety" });
    expect(removed.student.removedVehicleEarly).toBe(true);
    expect(apply(makeStudent(), { type: "remove_now_safety" }).kind).toBe("denied");
  });

  it("treats repeated actions as no-ops", () => {
    expect(
      apply(makeStudent({ stage: "prompt1_sent" }), { type: "prompt1_sent" }).kind,
    ).toBe("noop");
    expect(apply(makeStudent({ stage: "removed" }), { type: "remove" }).kind).toBe(
      "noop",
    );
    expect(apply(makeStudent({ stage: "resolved" }), { type: "resolve" }).kind).toBe(
      "noop",
    );
  });

  it("corrects a recorded stage without fabricating a prompt event", () => {
    const result = apply(
      makeStudent({
        stage: "removed",
        removedAt: "2026-10-01T00:55:00.000Z",
        removedVehicleEarly: false,
      }),
      { type: "correct_stage", target: "prompt1_sent" },
    );

    expect(result.kind).toBe("applied");
    expect(result.student.stage).toBe("prompt1_sent");
    expect(result.student.timerStartedAt).toBe(at);
    expect(result.student.timerEndsAt).toBe("2026-10-01T01:03:00.000Z");
    expect(result.student.removedAt).toBeUndefined();
    expect(result.event).toEqual({
      type: "stage_corrected",
      data: { fromStage: "removed", toStage: "prompt1_sent" },
    });
  });

  it("stops the timer when progress is corrected back to Flagged", () => {
    const result = apply(
      makeStudent({
        stage: "prompt2_sent",
        timerStartedAt: "2026-10-01T00:59:00.000Z",
        timerEndsAt: "2026-10-01T01:02:00.000Z",
      }),
      { type: "correct_stage", target: "flagged" },
    );

    expect(result.student.stage).toBe("flagged");
    expect(result.student.timerStartedAt).toBeUndefined();
    expect(result.student.timerEndsAt).toBeUndefined();
  });

  it("prevents moving-vehicle corrections into waiting-room steps", () => {
    const vehicle = makeStudent({ statuses: ["moving_vehicle"] });
    expect(
      apply(vehicle, { type: "correct_stage", target: "waiting_room" }).kind,
    ).toBe("denied");
    expect(
      apply(vehicle, { type: "correct_stage", target: "returned" }).kind,
    ).toBe("denied");
  });

  it("re-flags a resolved student at Prompt 1 with an incremented count", () => {
    const result = apply(makeStudent({ stage: "resolved", flagCount: 1 }), {
      type: "reflag",
      statuses: ["distracted"],
    });
    expect(result.student.stage).toBe("flagged");
    expect(result.student.flagCount).toBe(2);
    expect(result.student.statuses).toEqual(["distracted"]);
  });

  it("requires confirmation before re-flagging a cleared student", () => {
    const cleared = makeStudent({ stage: "cleared", clearedType: "ada" });
    expect(apply(cleared, { type: "reflag" }).kind).toBe("denied");
    const result = apply(cleared, { type: "reflag", clearedConfirmed: true });
    expect(result.student.stage).toBe("flagged");
    expect(result.student.clearedType).toBeUndefined();
  });

  it("uses 20-second timers in practice mode", () => {
    const result = applyWorkflowAction(
      makeStudent(),
      { type: "prompt1_sent" },
      { ...DEFAULT_SESSION_SETTINGS, practiceMode: true },
      at,
    );
    expect(result.student.timerEndsAt).toBe("2026-10-01T01:00:20.000Z");

    const corrected = applyWorkflowAction(
      makeStudent({ stage: "removed" }),
      { type: "correct_stage", target: "prompt2_sent" },
      { ...DEFAULT_SESSION_SETTINGS, practiceMode: true },
      at,
    );
    expect(corrected.student.timerEndsAt).toBe("2026-10-01T01:00:20.000Z");
  });

  it("provides a ten-second grace window only for recent message activity", () => {
    expect(
      graceWindowEndsAt(
        "2026-10-01T01:00:20.000Z",
        "2026-10-01T01:00:15.000Z",
      ),
    ).toBe("2026-10-01T01:00:30.000Z");
    expect(
      graceWindowEndsAt(
        "2026-10-01T01:00:20.000Z",
        "2026-10-01T01:00:09.000Z",
      ),
    ).toBeUndefined();
  });
});
