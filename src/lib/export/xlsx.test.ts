import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

import { buildSessionWorkbook, formatEasternTimestamp, REPORT_HEADERS } from "./xlsx";
import { CURRENT_SCHEMA_VERSION, DEFAULT_SESSION_SETTINGS, type Session } from "../store/model";

function sessionFixture(): Session {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: "555 010 2026_2026-10-01",
    meetingId: "555 010 2026",
    date: "2026-10-01",
    startedAt: "2026-10-01T16:00:00.000Z",
    endedAt: "2026-10-01T17:00:00.000Z",
    endReason: "manual",
    settings: { ...DEFAULT_SESSION_SETTINGS, yourName: "Taylor TF" },
    rosterNames: [],
    students: [
      { id: "student-1", displayName: "Jamie Park", parsedName: "Jamie", normalizedName: "jamie park", statuses: ["off_camera"], stage: "resolved", flagCount: 1, createdAt: "2026-10-01T16:01:00.000Z" },
      { id: "student-2", displayName: "Avery Kim", parsedName: "Avery", normalizedName: "avery kim", statuses: ["phone"], stage: "cleared", flagCount: 1, clearedType: "ada", clearedNote: "Approved exception confirmed.", createdAt: "2026-10-01T16:02:00.000Z" },
    ],
    events: [
      { id: "e1", studentId: "student-1", type: "student_flagged", at: "2026-10-01T16:01:00.000Z", data: { statuses: ["off_camera"] } },
      { id: "e2", studentId: "student-1", type: "prompt1_sent", at: "2026-10-01T16:02:00.000Z" },
      { id: "e3", studentId: "student-1", type: "prompt2_sent", at: "2026-10-01T16:05:00.000Z" },
      { id: "e4", studentId: "student-1", type: "moved_to_wr", at: "2026-10-01T16:08:00.000Z" },
      { id: "e5", studentId: "student-1", type: "admitted", at: "2026-10-01T16:11:00.000Z" },
      { id: "e6", studentId: "student-1", type: "return_message_sent", at: "2026-10-01T16:12:00.000Z" },
      { id: "e7", studentId: "student-1", type: "resolve", at: "2026-10-01T16:14:00.000Z" },
      { id: "e8", studentId: "student-2", type: "student_flagged", at: "2026-10-01T16:02:00.000Z", data: { statuses: ["phone"] } },
      { id: "e9", studentId: "student-2", type: "clear", at: "2026-10-01T16:03:00.000Z", data: { cleared: true, note: "Approved exception confirmed." } },
    ],
    firedAlerts: [],
  };
}

describe("P7 session workbook", () => {
  it("starts with the exact required columns and records the workflow in ET", async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await buildSessionWorkbook(sessionFixture()));
    const sheet = workbook.getWorksheet("Session Report");

    expect(sheet).toBeDefined();
    expect(sheet!.getRow(1).values).toEqual([undefined, ...REPORT_HEADERS]);
    expect(sheet!.views[0]).toMatchObject({ state: "frozen", ySplit: 1 });
    expect(sheet!.getRow(2).values).toEqual([
      undefined, "2026-10-01", "Jamie Park", "Off camera", "Taylor TF", "Sent",
      "10/01/2026, 12:02:00 PM EDT", "Sent", "10/01/2026, 12:05:00 PM EDT",
      "Resolved", "", "1", "10/01/2026, 12:08:00 PM EDT",
      "10/01/2026, 12:12:00 PM EDT", "", "No", "No",
    ]);
  });

  it("exports an Exception without exposing the exception type", async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await buildSessionWorkbook(sessionFixture()));
    const sheet = workbook.getWorksheet("Session Report")!;
    const exportedValues = JSON.stringify(sheet.getRow(3).values);

    expect(sheet.getCell("I3").value).toBe("Exception");
    expect(sheet.getCell("J3").value).toBe("Approved exception confirmed.");
    expect(sheet.getCell("P3").value).toBe("Yes");
    expect(exportedValues).not.toContain("ada");
  });

  it("does not treat a progress correction as a sent prompt", async () => {
    const fixture = sessionFixture();
    fixture.students = [{ ...fixture.students[0], stage: "prompt2_sent" }];
    fixture.events = [
      fixture.events[0],
      { id: "correction", studentId: "student-1", type: "stage_corrected", at: "2026-10-01T16:04:00.000Z", data: { fromStage: "flagged", toStage: "prompt2_sent" } },
    ];
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await buildSessionWorkbook(fixture));
    const sheet = workbook.getWorksheet("Session Report")!;

    expect(sheet.getCell("E2").value).toBe("Not sent");
    expect(sheet.getCell("F2").value).toBe("");
    expect(sheet.getCell("G2").value).toBe("Not sent");
    expect(sheet.getCell("H2").value).toBe("");
  });

  it("formats winter timestamps in Eastern Standard Time", () => {
    expect(formatEasternTimestamp("2026-12-01T17:00:00.000Z")).toBe("12/01/2026, 12:00:00 PM EST");
  });
});
