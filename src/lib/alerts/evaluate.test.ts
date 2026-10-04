import { describe, expect, it } from "vitest";

import type { Session, Stage, Student, StudentStatus } from "../store/model";
import { collectDueAlerts } from "./evaluate";

const NOW = new Date("2026-10-01T18:00:00.000Z").getTime();

describe("collectDueAlerts", () => {
  it.each([
    ["flagged", undefined, "prompt1_ready", "Prompt 1 ready for Avery Kim — copy and send now"],
    ["prompt1_sent", 30, "prompt2_warning", "Prompt 2 due in 30s for Avery Kim"],
    ["prompt2_sent", 30, "move_warning", "Move Avery Kim to waiting room in 30s"],
    ["waiting_room", 180, "waiting_message", "Send the waiting room message now"],
    ["waiting_room", 30, "admit_warning", "Admit Avery Kim back in 30s"],
    ["waiting_room", 0, "admit_due", "Avery Kim is ready to admit back"],
    ["returned", 180, "return_message", "Send the return message to Avery Kim"],
    ["returned", 30, "decision_warning", "Decide on Avery Kim: resolved or remove"],
    ["removed", undefined, "removal_recorded", "Removal recorded for Avery Kim"],
  ] as const)(
    "fires the expected workflow alert",
    (stage, secondsRemaining, expectedKind, expectedMessage) => {
      const session = makeSession(
        makeStudent(stage, secondsRemaining, ["out_of_frame"]),
      );
      const alerts = collectDueAlerts(session, NOW);
      expect(alerts).toContainEqual(
        expect.objectContaining({
          kind: expectedKind,
          message: expectedMessage,
        }),
      );
    },
  );

  it("adds the camera reminder to Prompt 1", () => {
    const alerts = collectDueAlerts(
      makeSession(makeStudent("flagged", undefined, ["off_camera"])),
      NOW,
    );
    expect(alerts[0].message).toContain("Ask to Turn On Camera");
  });

  it("uses a removal decision warning for the vehicle path", () => {
    const alerts = collectDueAlerts(
      makeSession(makeStudent("prompt2_sent", 20, ["moving_vehicle"])),
      NOW,
    );
    expect(alerts.map((alert) => alert.kind)).toEqual(["decision_warning"]);
  });

  it("does not fire a warning before its 30-second threshold", () => {
    const alerts = collectDueAlerts(
      makeSession(makeStudent("prompt1_sent", 31, ["out_of_frame"])),
      NOW,
    );
    expect(alerts).toEqual([]);
  });

  it.each([
    ["prompt1_sent", "prompt2_imminent", "Prompt 2 due in 10s for Avery Kim"],
    ["prompt2_sent", "move_imminent", "Move Avery Kim to waiting room in 10s"],
    ["waiting_room", "admit_imminent", "Admit Avery Kim back in 10s"],
    ["returned", "decision_imminent", "Decide on Avery Kim in 10s: resolved or remove"],
  ] as const)(
    "fires an urgent alert ten seconds before a timed action",
    (stage, expectedKind, expectedMessage) => {
      const alerts = collectDueAlerts(
        makeSession(makeStudent(stage, 10, ["out_of_frame"])),
        NOW,
      );
      expect(alerts).toContainEqual(
        expect.objectContaining({
          kind: expectedKind,
          message: expectedMessage,
        }),
      );
      expect(alerts.map(({ kind }) => kind)).not.toContain("prompt2_warning");
      expect(alerts.map(({ kind }) => kind)).not.toContain("move_warning");
      expect(alerts.map(({ kind }) => kind)).not.toContain("admit_warning");
      expect(alerts.map(({ kind }) => kind)).not.toContain("decision_warning");
    },
  );

  it("uses a ten-second decision alert for the vehicle path", () => {
    const alerts = collectDueAlerts(
      makeSession(makeStudent("prompt2_sent", 8, ["moving_vehicle"])),
      NOW,
    );
    expect(alerts).toContainEqual(
      expect.objectContaining({
        kind: "decision_imminent",
        message: "Decide on Avery Kim in 10s: resolved or remove",
      }),
    );
  });

  it("filters persisted alert IDs so refreshes do not repeat them", () => {
    const session = makeSession(makeStudent("flagged", undefined, ["phone"]));
    const first = collectDueAlerts(session, NOW);
    session.firedAlerts = [first[0].id];
    expect(collectDueAlerts(session, NOW)).toEqual([]);
  });

  it("uses the flag count so re-flagged students receive a fresh Prompt 1 alert", () => {
    const student = makeStudent("flagged", undefined, ["phone"]);
    const oldId = `${student.id}:1:prompt1_ready`;
    student.flagCount = 2;
    const alerts = collectDueAlerts(
      { ...makeSession(student), firedAlerts: [oldId] },
      NOW,
    );
    expect(alerts[0].id).toBe(`${student.id}:2:prompt1_ready`);
  });

  it("delays admit-due during the message grace window", () => {
    const student = makeStudent("waiting_room", 0, ["out_of_frame"]);
    const session = makeSession(student);
    const touchedAt = new Date(NOW - 5_000).toISOString();
    expect(collectDueAlerts(session, NOW, { [student.id]: touchedAt }).map((alert) => alert.kind)).not.toContain("admit_due");
    expect(collectDueAlerts(session, NOW + 10_000, { [student.id]: touchedAt }).map((alert) => alert.kind)).toContain("admit_due");
  });
});

function makeStudent(
  stage: Stage,
  secondsRemaining: number | undefined,
  statuses: StudentStatus[],
): Student {
  return {
    id: "student-avery",
    displayName: "Avery Kim",
    parsedName: "Avery",
    normalizedName: "avery kim",
    statuses,
    stage,
    flagCount: 1,
    createdAt: new Date(NOW - 60_000).toISOString(),
    timerStartedAt:
      secondsRemaining === undefined
        ? undefined
        : new Date(NOW - 150_000).toISOString(),
    timerEndsAt:
      secondsRemaining === undefined
        ? undefined
        : new Date(NOW + secondsRemaining * 1_000).toISOString(),
  };
}

function makeSession(student: Student): Session {
  return {
    schemaVersion: 1,
    id: "123_2026-10-01",
    meetingId: "123",
    date: "2026-10-01",
    startedAt: new Date(NOW - 600_000).toISOString(),
    settings: {
      prompt1S: 180,
      prompt2S: 180,
      waitingRoomS: 180,
      observeS: 180,
      practiceMode: false,
    },
    rosterNames: [],
    students: [student],
    events: [],
    firedAlerts: [],
  };
}
