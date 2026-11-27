import type { Session, SessionEvent, Student } from "../store/model";
import { statusLabel } from "../students";

export const REPORT_HEADERS = [
  "Session Date", "Student Name", "Reason", "TF", "1st Check-in",
  "1st Check-in Timestamp", "2nd Check-in", "2nd Check-in Timestamp",
  "Handoff Status", "TF Notes", "Flag Count", "Waiting Room Timestamp(s)",
  "Return Timestamp(s)", "Removal Timestamp", "Moving Vehicle Early Exit",
  "Exception",
] as const;

export async function downloadSessionWorkbook(session: Session): Promise<void> {
  const buffer = await buildSessionWorkbook(session);
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `present_${session.meetingId}_${session.date}.xlsx`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function buildSessionWorkbook(session: Session): Promise<ArrayBuffer> {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Present";
  workbook.created = new Date();

  const report = workbook.addWorksheet("Session Report", {
    views: [{ state: "frozen", ySplit: 1 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  report.columns = REPORT_HEADERS.map((header, index) => ({
    header,
    key: `column${index + 1}`,
    width: columnWidth(header),
  }));
  for (const student of session.students) report.addRow(buildReportRow(session, student));

  report.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, report.rowCount), column: REPORT_HEADERS.length },
  };
  report.getRow(1).height = 30;
  report.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF356B5B" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: "FF1F473D" } } };
  });
  report.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    row.alignment = { vertical: "top", wrapText: true };
    if (rowNumber % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F8F6" } };
      });
    }
  });

  return workbook.xlsx.writeBuffer();
}

function buildReportRow(session: Session, student: Student): string[] {
  const events = session.events.filter((event) => event.studentId === student.id);
  const prompt1 = firstEvent(events, "prompt1_sent");
  const prompt2 = firstEvent(events, "prompt2_sent");
  const waitingRoomEvents = eventsOfType(events, "moved_to_wr");
  const returnEvents = eventsOfType(events, "return_message_sent");
  const recordedReturns = returnEvents.length > 0
    ? returnEvents
    : eventsOfType(events, "admitted");
  const removal = firstEvent(events, "remove") ?? firstEvent(events, "remove_now_safety") ?? latestCorrectionToRemoved(events);

  return [
    session.date,
    student.displayName,
    flaggedReasons(student, events),
    session.settings.yourName?.trim() ?? "",
    prompt1 ? "Sent" : "Not sent",
    prompt1 ? formatEasternTimestamp(prompt1.at) : "",
    prompt2 ? "Sent" : "Not sent",
    prompt2 ? formatEasternTimestamp(prompt2.at) : "",
    handoffStatus(student),
    student.clearedNote ?? "",
    String(student.flagCount),
    waitingRoomEvents.map((event) => formatEasternTimestamp(event.at)).join("\n"),
    recordedReturns.map((event) => formatEasternTimestamp(event.at)).join("\n"),
    removal ? formatEasternTimestamp(removal.at) : "",
    student.removedVehicleEarly ? "Yes" : "No",
    student.stage === "cleared" ? "Yes" : "No",
  ];
}

function flaggedReasons(student: Student, events: readonly SessionEvent[]): string {
  const reasons = new Set(student.statuses);
  for (const event of events) {
    if (event.type !== "student_flagged" && event.type !== "reflag") continue;
    const statuses = event.data?.statuses;
    if (!Array.isArray(statuses)) continue;
    for (const status of statuses) {
      if (typeof status === "string" && isStudentStatus(status)) reasons.add(status);
    }
  }
  return [...reasons].map(statusLabel).join(", ");
}

function isStudentStatus(value: string): value is Student["statuses"][number] {
  return ["off_camera", "out_of_frame", "phone", "moving_vehicle", "distracted"].includes(value);
}

function handoffStatus(student: Student): string {
  if (student.stage === "resolved") return "Resolved";
  if (student.stage === "removed") return "Removed";
  if (student.stage === "cleared") return "Exception";
  return "Still in workflow at session end";
}

function firstEvent(events: readonly SessionEvent[], type: string): SessionEvent | undefined {
  return events.find((event) => event.type === type);
}

function eventsOfType(events: readonly SessionEvent[], type: string): SessionEvent[] {
  return events.filter((event) => event.type === type);
}

function latestCorrectionToRemoved(events: readonly SessionEvent[]): SessionEvent | undefined {
  return [...events].reverse().find(
    (event) => event.type === "stage_corrected" && event.data?.toStage === "removed",
  );
}

export function formatEasternTimestamp(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric",
    minute: "2-digit", second: "2-digit", timeZoneName: "short",
  }).format(new Date(value));
}

function columnWidth(header: string): number {
  const widths: Record<string, number> = {
    "Session Date": 15, "Student Name": 24, Reason: 28, TF: 18,
    "1st Check-in": 16, "1st Check-in Timestamp": 25, "2nd Check-in": 16,
    "2nd Check-in Timestamp": 25, "Handoff Status": 30, "TF Notes": 32,
    "Flag Count": 12, "Waiting Room Timestamp(s)": 27, "Return Timestamp(s)": 27,
    "Removal Timestamp": 25, "Moving Vehicle Early Exit": 20, Exception: 12,
  };
  return widths[header] ?? 18;
}
