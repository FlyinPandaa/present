import type { AlertCandidate } from "./evaluate";

export type DisplayAlert = {
  id: string;
  message: string;
  studentId: string;
};

export type AlertState = {
  active: DisplayAlert[];
  queued: DisplayAlert[];
};

export function toDisplayAlerts(candidates: AlertCandidate[]): DisplayAlert[] {
  const admitDue = candidates.filter((alert) => alert.kind === "admit_due");
  const otherAlerts = candidates
    .filter((alert) => alert.kind !== "admit_due")
    .map(toDisplayAlert);

  if (admitDue.length === 0) return otherAlerts;
  const message =
    admitDue.length === 1
      ? "1 student ready to admit back"
      : `${admitDue.length} students ready to admit back`;
  return [
    ...otherAlerts,
    {
      id: admitDue.map((alert) => alert.id).join("|"),
      message,
      studentId: admitDue[0].studentId,
    },
  ];
}

export function addDisplayAlerts(
  current: AlertState,
  incoming: DisplayAlert[],
): AlertState {
  const knownIds = new Set(
    [...current.active, ...current.queued].map((alert) => alert.id),
  );
  const unique = incoming.filter((alert) => !knownIds.has(alert.id));
  const availableSlots = Math.max(0, 3 - current.active.length);
  return {
    active: [...current.active, ...unique.slice(0, availableSlots)],
    queued: [...current.queued, ...unique.slice(availableSlots)],
  };
}

export function dismissAlert(current: AlertState, alertId: string): AlertState {
  const active = current.active.filter((alert) => alert.id !== alertId);
  const availableSlots = Math.max(0, 3 - active.length);
  return {
    active: [...active, ...current.queued.slice(0, availableSlots)],
    queued: current.queued.slice(availableSlots),
  };
}

function toDisplayAlert(alert: AlertCandidate): DisplayAlert {
  return {
    id: alert.id,
    message: alert.message,
    studentId: alert.studentId,
  };
}
