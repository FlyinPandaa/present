export const CURRENT_SCHEMA_VERSION = 1 as const;

export type Stage =
  | "flagged"
  | "prompt1_sent"
  | "prompt2_sent"
  | "waiting_room"
  | "returned"
  | "resolved"
  | "cleared"
  | "removed";

export type StudentStatus =
  | "off_camera"
  | "out_of_frame"
  | "phone"
  | "moving_vehicle"
  | "distracted";

export const STATUS_OPTIONS: ReadonlyArray<{
  key: "1" | "2" | "3" | "4" | "5";
  value: StudentStatus;
  label: string;
}> = [
  { key: "1", value: "off_camera", label: "Off camera" },
  { key: "2", value: "out_of_frame", label: "Out of frame" },
  { key: "3", value: "phone", label: "Phone" },
  { key: "4", value: "moving_vehicle", label: "Moving vehicle" },
  { key: "5", value: "distracted", label: "Distracted" },
];

export type SessionSettings = {
  prompt1S: number;
  prompt2S: number;
  waitingRoomS: number;
  observeS: number;
  practiceMode: boolean;
  yourName?: string;
};

export type Student = {
  id: string;
  displayName: string;
  parsedName: string;
  normalizedName: string;
  statuses: StudentStatus[];
  templateStatus?: StudentStatus;
  stage: Stage;
  timerStartedAt?: string;
  timerEndsAt?: string;
  flagCount: number;
  clearedType?: "ada" | "two_devices" | "stationary_vehicle";
  clearedNote?: string;
  removedAt?: string;
  removedVehicleEarly?: boolean;
  createdAt: string;
};

export type SessionEvent = {
  id: string;
  studentId?: string;
  type: string;
  at: string;
  data?: Record<string, unknown>;
};

export type Session = {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  id: string;
  meetingId: string;
  date: string;
  startedAt: string;
  autoEndAt?: string;
  endedAt?: string;
  endReason?: "manual" | "auto";
  settings: SessionSettings;
  rosterNames: string[];
  students: Student[];
  events: SessionEvent[];
  firedAlerts: string[];
};

export const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  prompt1S: 180,
  prompt2S: 180,
  waitingRoomS: 180,
  observeS: 180,
  practiceMode: false,
};
