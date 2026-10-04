import type { Session, Student } from "../store/model";
import { graceWindowEndsAt } from "../workflow/machine";

export type AlertKind =
  | "prompt1_ready"
  | "prompt2_warning"
  | "prompt2_imminent"
  | "move_warning"
  | "move_imminent"
  | "waiting_message"
  | "admit_warning"
  | "admit_imminent"
  | "admit_due"
  | "return_message"
  | "decision_warning"
  | "decision_imminent"
  | "removal_recorded";

export type AlertCandidate = {
  id: string;
  kind: AlertKind;
  message: string;
  studentId: string;
};

export function collectDueAlerts(
  session: Session,
  now: number,
  messageTouchedAt: Readonly<Record<string, string>> = {},
): AlertCandidate[] {
  const fired = new Set(session.firedAlerts);
  return session.students.flatMap((student) =>
    alertsForStudent(student, now, messageTouchedAt[student.id]).filter(
      (alert) => !fired.has(alert.id),
    ),
  );
}

function alertsForStudent(
  student: Student,
  now: number,
  touchedAt?: string,
): AlertCandidate[] {
  const prefix = `${student.id}:${student.flagCount}`;
  const candidate = (kind: AlertKind, message: string): AlertCandidate => ({
    id: `${prefix}:${kind}`,
    kind,
    message,
    studentId: student.id,
  });
  const name = student.displayName;
  const timerEnd = student.timerEndsAt
    ? new Date(student.timerEndsAt).getTime()
    : undefined;
  const warningDue =
    timerEnd !== undefined &&
    now >= timerEnd - 30_000 &&
    now < timerEnd - 10_000;
  const imminentDue =
    timerEnd !== undefined && now >= timerEnd - 10_000 && now < timerEnd;

  if (student.stage === "flagged") {
    const cameraReminder = student.statuses.includes("off_camera")
      ? " — Ask to Turn On Camera"
      : "";
    return [
      candidate(
        "prompt1_ready",
        `Prompt 1 ready for ${name} — copy and send now${cameraReminder}`,
      ),
    ];
  }

  if (student.stage === "prompt1_sent") {
    if (imminentDue) {
      return [candidate("prompt2_imminent", `Prompt 2 due in 10s for ${name}`)];
    }
    if (warningDue) {
      return [candidate("prompt2_warning", `Prompt 2 due in 30s for ${name}`)];
    }
  }

  if (student.stage === "prompt2_sent") {
    const vehicle = student.statuses.includes("moving_vehicle");
    if (imminentDue) {
      return [
        vehicle
          ? candidate(
              "decision_imminent",
              `Decide on ${name} in 10s: resolved or remove`,
            )
          : candidate(
              "move_imminent",
              `Move ${name} to waiting room in 10s`,
            ),
      ];
    }
    if (warningDue) {
      return [
        vehicle
          ? candidate(
              "decision_warning",
              `Decide on ${name}: resolved or remove`,
            )
          : candidate(
              "move_warning",
              `Move ${name} to waiting room in 30s`,
            ),
      ];
    }
  }

  if (student.stage === "waiting_room") {
    const alerts = [
      candidate("waiting_message", "Send the waiting room message now"),
    ];
    if (warningDue) {
      alerts.push(candidate("admit_warning", `Admit ${name} back in 30s`));
    }
    if (imminentDue) {
      alerts.push(candidate("admit_imminent", `Admit ${name} back in 10s`));
    }
    if (timerEnd !== undefined && now >= effectiveDueTime(student, touchedAt)) {
      alerts.push(candidate("admit_due", `${name} is ready to admit back`));
    }
    return alerts;
  }

  if (student.stage === "returned") {
    const alerts = [
      candidate("return_message", `Send the return message to ${name}`),
    ];
    if (warningDue) {
      alerts.push(
        candidate(
          "decision_warning",
          `Decide on ${name}: resolved or remove`,
        ),
      );
    }
    if (imminentDue) {
      alerts.push(
        candidate(
          "decision_imminent",
          `Decide on ${name} in 10s: resolved or remove`,
        ),
      );
    }
    return alerts;
  }

  if (student.stage === "removed") {
    return [
      candidate("removal_recorded", `Removal recorded for ${name}`),
    ];
  }

  return [];
}

function effectiveDueTime(student: Student, touchedAt?: string): number {
  const graceEnd = graceWindowEndsAt(student.timerEndsAt, touchedAt);
  return new Date(graceEnd ?? student.timerEndsAt!).getTime();
}
