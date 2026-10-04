import { describe, expect, it } from "vitest";

import { LocalStorageStore, SessionDataError } from "./localStorageStore";
import { CURRENT_SCHEMA_VERSION } from "./model";

class MemoryStorage {
  private readonly values = new Map<string, string>();

  get length(): number {
    return this.values.size;
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }
}

describe("LocalStorageStore", () => {
  it("saves and loads a session using namespaced keys", () => {
    const storage = new MemoryStorage();
    const store = new LocalStorageStore(storage);

    const started = store.startSession({
      meetingId: "842 1937 5520",
      date: "2026-09-30",
      startedAt: "2026-10-01T02:00:00.000Z",
      rosterNames: ["Jordan Lee", "Priya Nair"],
    });

    expect(started.id).toBe("842 1937 5520_2026-09-30");
    expect(started.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(store.loadSession(started.id)).toEqual(started);
    expect(store.loadCurrentSession()).toEqual(started);
  });

  it("resumes an existing session instead of overwriting it", () => {
    const storage = new MemoryStorage();
    const store = new LocalStorageStore(storage);
    const original = store.startSession({
      meetingId: "123 456 7890",
      date: "2026-09-30",
      startedAt: "2026-10-01T01:00:00.000Z",
    });

    const resumed = store.startSession({
      meetingId: "123 456 7890",
      date: "2026-09-30",
      startedAt: "2026-10-01T03:00:00.000Z",
    });

    expect(resumed).toEqual(original);
  });

  it("clears only the current-session pointer when leaving", () => {
    const storage = new MemoryStorage();
    const store = new LocalStorageStore(storage);
    const session = store.startSession({
      meetingId: "246 810 1214",
      date: "2026-09-30",
    });

    store.leaveCurrentSession();

    expect(store.loadCurrentSession()).toBeNull();
    expect(store.loadSession(session.id)).toEqual(session);
  });

  it("rejects data without the current schema version", () => {
    const storage = new MemoryStorage();
    storage.setItem(
      "present:session:future_2026-09-30",
      JSON.stringify({ schemaVersion: 2 }),
    );
    const store = new LocalStorageStore(storage);

    expect(() => store.loadSession("future_2026-09-30")).toThrow(
      new SessionDataError("Unsupported session schema version: 2."),
    );
  });

  it("updates settings, ends, and reopens a session", () => {
    const storage = new MemoryStorage();
    const store = new LocalStorageStore(storage);
    const session = store.startSession({
      meetingId: "555 100 2000",
      date: "2026-09-30",
      startedAt: "2026-10-01T00:00:00.000Z",
    });
    expect(session.autoEndAt).toBe("2026-10-01T03:00:00.000Z");

    const configured = store.updateSettings(session.id, {
      practiceMode: true,
      yourName: "Morgan Lee",
    });
    expect(configured.settings.practiceMode).toBe(true);
    expect(configured.settings.yourName).toBe("Morgan Lee");

    const ended = store.endSession(
      session.id,
      "2026-10-01T03:00:00.000Z",
      "manual",
    );
    expect(ended.endedAt).toBe("2026-10-01T03:00:00.000Z");
    expect(ended.endReason).toBe("manual");

    const reopened = store.reopenSession(
      session.id,
      "2026-10-01T03:04:00.000Z",
    );
    expect(reopened.endedAt).toBeUndefined();
    expect(reopened.events.at(-1)?.type).toBe("session_reopened");
    expect(reopened.autoEndAt).toBe("2026-10-01T04:00:00.000Z");
    expect(reopened.events.at(-1)?.data).toEqual({
      autoEndAt: "2026-10-01T04:00:00.000Z",
    });

    store.endSession(
      session.id,
      "2026-10-01T03:05:00.000Z",
      "manual",
    );
    const reopenedAgain = store.reopenSession(
      session.id,
      "2026-10-01T03:06:00.000Z",
    );
    expect(reopenedAgain.autoEndAt).toBe("2026-10-01T05:00:00.000Z");
  });

  it("clears ended sessions after ten minutes", () => {
    const storage = new MemoryStorage();
    const store = new LocalStorageStore(storage);
    const session = store.startSession({
      meetingId: "555 300 4000",
      date: "2026-09-30",
    });
    store.endSession(session.id, "2026-10-01T03:00:00.000Z", "manual");

    expect(
      store.clearExpiredSessions(new Date("2026-10-01T03:09:59.000Z")),
    ).toEqual([]);
    expect(
      store.clearExpiredSessions(new Date("2026-10-01T03:10:00.000Z")),
    ).toEqual([session.id]);
    expect(store.loadSession(session.id)).toBeNull();
    expect(store.loadCurrentSession()).toBeNull();
  });

  it("adds and renames students through action-shaped methods", () => {
    const storage = new MemoryStorage();
    const store = new LocalStorageStore(storage);
    const session = store.startSession({
      meetingId: "555 600 7000",
      date: "2026-09-30",
    });

    const added = store.addStudent(session.id, {
      displayName: "Alejandro (Alex) Rodriguez",
      parsedName: "Alex",
      normalizedName: "alejandro rodriguez",
      statuses: ["off_camera", "distracted"],
      createdAt: "2026-10-01T01:00:00.000Z",
    });
    expect(added.student.stage).toBe("flagged");
    expect(added.student.flagCount).toBe(1);
    expect(added.session.students).toHaveLength(1);

    const renamed = store.renameStudent(session.id, added.student.id, {
      displayName: "Alejandro Rodriguez",
      parsedName: "Alejandro",
      normalizedName: "alejandro rodriguez",
    });
    expect(renamed.students[0].displayName).toBe("Alejandro Rodriguez");
    expect(renamed.events.at(-1)?.type).toBe("student_renamed");
  });

  it("keeps adding 30 fake students lightweight", () => {
    const storage = new MemoryStorage();
    const store = new LocalStorageStore(storage);
    let session = store.startSession({
      meetingId: "555 800 9000",
      date: "2026-09-30",
    });

    for (let index = 1; index <= 30; index += 1) {
      session = store.addStudent(session.id, {
        displayName: `Student ${index}`,
        parsedName: "Student",
        normalizedName: `student ${index}`,
        statuses: ["off_camera"],
      }).session;
    }

    expect(session.students).toHaveLength(30);
    expect(store.loadSession(session.id)?.students).toHaveLength(30);
  });

  it("persists applied workflow actions but not denied or repeated actions", () => {
    const storage = new MemoryStorage();
    const store = new LocalStorageStore(storage);
    const started = store.startSession({
      meetingId: "555 222 3333",
      date: "2026-09-30",
    });
    const added = store.addStudent(started.id, {
      displayName: "Jordan Lee",
      parsedName: "Jordan",
      normalizedName: "jordan lee",
      statuses: ["off_camera"],
    });
    const eventCount = added.session.events.length;

    const denied = store.applyAction(started.id, added.student.id, {
      type: "prompt2_sent",
    });
    expect(denied.transition.kind).toBe("denied");
    expect(denied.session.events).toHaveLength(eventCount);

    const applied = store.applyAction(
      started.id,
      added.student.id,
      { type: "prompt1_sent" },
      "2026-10-01T01:00:00.000Z",
    );
    expect(applied.transition.kind).toBe("applied");
    expect(applied.session.events).toHaveLength(eventCount + 1);

    const repeated = store.applyAction(started.id, added.student.id, {
      type: "prompt1_sent",
    });
    expect(repeated.transition.kind).toBe("noop");
    expect(repeated.session.events).toHaveLength(eventCount + 1);
  });

  it("persists stage corrections and resets that student's fired alerts", () => {
    const storage = new MemoryStorage();
    const store = new LocalStorageStore(storage);
    const started = store.startSession({
      meetingId: "555 222 4444",
      date: "2026-10-01",
    });
    const added = store.addStudent(started.id, {
      displayName: "Avery Kim",
      parsedName: "Avery",
      normalizedName: "avery kim",
      statuses: ["off_camera"],
    });
    store.markAlertsFired(started.id, [
      `${added.student.id}:1:prompt1_ready`,
      "another-student:1:prompt1_ready",
    ]);

    const corrected = store.applyAction(
      started.id,
      added.student.id,
      { type: "correct_stage", target: "prompt2_sent" },
      "2026-10-01T01:00:00.000Z",
    );

    expect(corrected.session.events.at(-1)).toMatchObject({
      studentId: added.student.id,
      type: "stage_corrected",
      at: "2026-10-01T01:00:00.000Z",
      data: { fromStage: "flagged", toStage: "prompt2_sent" },
    });
    expect(corrected.session.firedAlerts).toEqual([
      "another-student:1:prompt1_ready",
    ]);
  });

  it("persists fired alert IDs without duplicates", () => {
    const storage = new MemoryStorage();
    const store = new LocalStorageStore(storage);
    const session = store.startSession({
      meetingId: "555 444 1212",
      date: "2026-10-01",
    });

    const updated = store.markAlertsFired(session.id, [
      "student-1:1:prompt1_ready",
      "student-1:1:prompt1_ready",
      "student-2:1:prompt1_ready",
    ]);

    expect(updated.firedAlerts).toEqual([
      "student-1:1:prompt1_ready",
      "student-2:1:prompt1_ready",
    ]);
    expect(store.loadSession(session.id)?.firedAlerts).toEqual(
      updated.firedAlerts,
    );
  });

  it("bulk-admits three students, records three events, and starts three observe timers", () => {
    const storage = new MemoryStorage();
    const store = new LocalStorageStore(storage);
    const started = store.startSession({
      meetingId: "555 333 6060",
      date: "2026-10-01",
      settings: { observeS: 180 },
    });
    const studentIds = ["Avery Kim", "Jordan Lee", "Casey Nguyen"].map(
      (displayName) =>
        store.addStudent(started.id, {
          displayName,
          parsedName: displayName.split(" ")[0],
          normalizedName: displayName.toLowerCase(),
          statuses: ["off_camera"],
        }).student.id,
    );

    for (const studentId of studentIds) {
      store.applyAction(started.id, studentId, { type: "prompt1_sent" });
      store.applyAction(started.id, studentId, { type: "prompt2_sent" });
      store.applyAction(started.id, studentId, { type: "moved_to_wr" });
    }

    const before = store.loadSession(started.id)!;
    const admittedAt = "2026-10-01T18:00:00.000Z";
    const result = store.applyActions(
      started.id,
      studentIds,
      { type: "admitted" },
      admittedAt,
    );

    expect(result.transitions.every(({ transition }) => transition.kind === "applied")).toBe(true);
    expect(result.session.events).toHaveLength(before.events.length + 3);
    expect(result.session.events.slice(-3).map(({ type }) => type)).toEqual([
      "admitted",
      "admitted",
      "admitted",
    ]);
    expect(
      result.session.students
        .filter(({ id }) => studentIds.includes(id))
        .map(({ stage, timerEndsAt }) => ({ stage, timerEndsAt })),
    ).toEqual(
      Array.from({ length: 3 }, () => ({
        stage: "returned",
        timerEndsAt: "2026-10-01T18:03:00.000Z",
      })),
    );
  });
});
