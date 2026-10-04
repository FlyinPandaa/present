export const SESSION_AUTO_END_MS = 3 * 60 * 60 * 1000;
export const SESSION_REOPEN_EXTENSION_MS = 60 * 60 * 1000;
export const ENDED_SESSION_RETENTION_MS = 10 * 60 * 1000;

export function getSessionAutoEndAt(session: {
  startedAt: string;
  autoEndAt?: string;
}): string {
  return (
    session.autoEndAt ??
    new Date(
      new Date(session.startedAt).getTime() + SESSION_AUTO_END_MS,
    ).toISOString()
  );
}

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatSessionDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

export function formatHeaderDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(year, month - 1, day));
}

export function formatClock(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

export function formatCountdown(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function sessionIdFor(meetingId: string, date: string): string {
  return `${meetingId.trim()}_${date}`;
}
