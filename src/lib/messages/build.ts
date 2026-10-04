import type { SessionSettings, Student, StudentStatus } from "../store/model";
import {
  INITIAL_PROMPTS,
  RETURN_MESSAGE,
  STANDARD_PROMPT_2_ENDING,
  VEHICLE_PROMPT_2_ENDING,
  WAITING_ROOM_MESSAGE,
} from "./templates";

export type MessageKind =
  | "prompt1"
  | "prompt2"
  | "move"
  | "waiting_room"
  | "return"
  | "removal";

export function defaultTemplateStatus(student: Student): StudentStatus {
  if (student.statuses.includes("moving_vehicle")) return "moving_vehicle";
  if (student.templateStatus && student.statuses.includes(student.templateStatus)) {
    return student.templateStatus;
  }
  return student.statuses[0] ?? "off_camera";
}

export function buildPrompt1(status: StudentStatus): string {
  return INITIAL_PROMPTS[status];
}

export function buildPrompt2(
  name: string,
  status: StudentStatus,
  minuteMark: string,
): string {
  const ending =
    status === "moving_vehicle"
      ? VEHICLE_PROMPT_2_ENDING
      : STANDARD_PROMPT_2_ENDING;
  return replaceMinuteMark(
    `Hi ${name}! Popping this message here once more:\n\n${buildPrompt1(status)}\n\n${ending}`,
    minuteMark,
  );
}

export function buildMoveNotice(name: string): string {
  return `Hi ${name}! Since I haven't gotten a response from you yet, I'm moving you to\nthe waiting room now. This'll hopefully grab your attention and give you a\nfew minutes to get ready to fulfill the standards of engagement for this\nspace!`;
}

export function buildWaitingRoomMessage(minuteMark: string): string {
  return replaceMinuteMark(WAITING_ROOM_MESSAGE, minuteMark);
}

export function buildReturnMessage(minuteMark: string): string {
  return replaceMinuteMark(RETURN_MESSAGE, minuteMark);
}

export function buildRemovalMessage(name: string): string {
  return `Hi ${name}, since I haven't been able to get in contact with you, I'll be\ngoing ahead and removing you from the session now. I hope to see you again\nnext session! 🧡`;
}

export function formatMinuteMark(value: Date | string | number): string {
  const date = new Date(value);
  const rounded = new Date(Math.ceil(date.getTime() / 60_000) * 60_000);
  return `:${String(rounded.getMinutes()).padStart(2, "0")}`;
}

export function deadlineMark(
  transitionTime: Date | string | number,
  timerSeconds: number,
): string {
  return formatMinuteMark(new Date(transitionTime).getTime() + timerSeconds * 1_000);
}

export function effectiveTimerSeconds(
  settings: SessionSettings,
  key: "prompt2S" | "waitingRoomS" | "observeS",
): number {
  return settings.practiceMode ? 20 : settings[key];
}

export function replaceMinuteMark(message: string, minuteMark: string): string {
  return message.replaceAll(":XX", minuteMark);
}
