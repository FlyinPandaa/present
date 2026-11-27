import type {
  SessionSettings,
  Stage,
  Student,
  StudentStatus,
} from "../store/model";

export type WorkflowAction =
  | { type: "prompt1_sent" }
  | { type: "prompt2_sent" }
  | { type: "moved_to_wr" }
  | { type: "admitted" }
  | { type: "return_message_sent" }
  | { type: "resolve" }
  | {
      type: "clear";
      clearedType?: NonNullable<Student["clearedType"]>;
      note?: string;
    }
  | { type: "remove" }
  | { type: "remove_now_safety" }
  | {
      type: "correct_stage";
      target: Exclude<Stage, "cleared">;
    }
  | {
      type: "reflag";
      statuses?: StudentStatus[];
      templateStatus?: StudentStatus;
      clearedConfirmed?: boolean;
    };

export type TransitionResult = {
  kind: "applied" | "noop" | "denied";
  student: Student;
  reason?: string;
  event?: {
    type: string;
    data?: Record<string, unknown>;
  };
};

const ACTIVE_STAGES = new Set<Stage>([
  "flagged",
  "prompt1_sent",
  "prompt2_sent",
  "waiting_room",
  "returned",
]);

export function applyWorkflowAction(
  student: Student,
  action: WorkflowAction,
  settings: SessionSettings,
  at: string,
): TransitionResult {
  const vehicle = student.statuses.includes("moving_vehicle");

  switch (action.type) {
    case "prompt1_sent":
      if (student.stage === "flagged") {
        return applied(
          startTimer(student, "prompt1_sent", timerSeconds(settings, "prompt1S"), at),
          action.type,
        );
      }
      return alreadyOrDenied(student, action.type, [
        "prompt1_sent",
        "prompt2_sent",
        "waiting_room",
        "returned",
        "removed",
      ]);

    case "prompt2_sent":
      if (student.stage === "prompt1_sent") {
        return applied(
          startTimer(student, "prompt2_sent", timerSeconds(settings, "prompt2S"), at),
          action.type,
        );
      }
      return alreadyOrDenied(student, action.type, [
        "prompt2_sent",
        "waiting_room",
        "returned",
        "removed",
      ]);

    case "moved_to_wr":
      if (vehicle) return denied(student, "Moving-vehicle cases do not use the waiting room.");
      if (student.stage === "prompt2_sent") {
        return applied(
          startTimer(
            student,
            "waiting_room",
            timerSeconds(settings, "waitingRoomS"),
            at,
          ),
          action.type,
        );
      }
      return alreadyOrDenied(student, action.type, [
        "waiting_room",
        "returned",
        "removed",
      ]);

    case "admitted":
      if (vehicle) return denied(student, "Moving-vehicle cases are never admitted from waiting.");
      if (student.stage === "waiting_room") {
        return applied(
          stopTimer(student, "returned"),
          action.type,
        );
      }
      return alreadyOrDenied(student, action.type, ["returned", "removed"]);

    case "return_message_sent":
      if (student.stage === "returned" && !student.timerEndsAt) {
        return applied(
          startTimer(student, "returned", timerSeconds(settings, "observeS"), at),
          action.type,
        );
      }
      if (student.stage === "returned") return noop(student);
      return denied(student, "return_message_sent is only allowed after a student is admitted.");

    case "resolve":
      if (student.stage === "resolved") return noop(student);
      if (!ACTIVE_STAGES.has(student.stage)) {
        return denied(student, "Only an active workflow can be resolved.");
      }
      return applied(stopTimer(student, "resolved"), action.type);

    case "clear":
      if (student.stage === "cleared") return noop(student);
      if (!ACTIVE_STAGES.has(student.stage)) {
        return denied(student, "Only an active workflow can be marked as an Exception.");
      }
      const cleared = stopTimer(student, "cleared");
      if (action.clearedType) cleared.clearedType = action.clearedType;
      if (action.note?.trim()) cleared.clearedNote = action.note.trim();
      return applied(
        cleared,
        action.type,
        { cleared: true, note: action.note?.trim() || undefined },
      );

    case "remove":
      if (student.stage === "removed") return noop(student);
      if (
        student.stage !== "returned" &&
        !(vehicle && student.stage === "prompt2_sent")
      ) {
        return denied(student, "Removal is not available at this workflow stage.");
      }
      return applied(
        {
          ...stopTimer(student, "removed"),
          removedAt: at,
          removedVehicleEarly: false,
        },
        action.type,
      );

    case "remove_now_safety":
      if (student.stage === "removed") return noop(student);
      if (!vehicle || !ACTIVE_STAGES.has(student.stage)) {
        return denied(
          student,
          "Safety removal is available only for an active moving-vehicle case.",
        );
      }
      return applied(
        {
          ...stopTimer(student, "removed"),
          removedAt: at,
          removedVehicleEarly: true,
        },
        action.type,
      );

    case "correct_stage": {
      if (student.stage === action.target) return noop(student);
      if (
        vehicle &&
        (action.target === "waiting_room" || action.target === "returned")
      ) {
        return denied(
          student,
          "Moving-vehicle cases do not use Waiting room or Return.",
        );
      }

      const fromStage = student.stage;
      const reset = clearOutcomeData(student);
      let corrected: Student;
      switch (action.target) {
        case "flagged":
          corrected = stopTimer(reset, "flagged");
          break;
        case "prompt1_sent":
          corrected = startTimer(
            reset,
            "prompt1_sent",
            timerSeconds(settings, "prompt1S"),
            at,
          );
          break;
        case "prompt2_sent":
          corrected = startTimer(
            reset,
            "prompt2_sent",
            timerSeconds(settings, "prompt2S"),
            at,
          );
          break;
        case "waiting_room":
          corrected = startTimer(
            reset,
            "waiting_room",
            timerSeconds(settings, "waitingRoomS"),
            at,
          );
          break;
        case "returned":
          corrected = startTimer(
            reset,
            "returned",
            timerSeconds(settings, "observeS"),
            at,
          );
          break;
        case "resolved":
          corrected = stopTimer(reset, "resolved");
          break;
        case "removed":
          corrected = {
            ...stopTimer(reset, "removed"),
            removedAt: at,
            removedVehicleEarly: false,
          };
          break;
      }

      return applied(corrected, "stage_corrected", {
        fromStage,
        toStage: action.target,
      });
    }

    case "reflag": {
      if (student.stage === "flagged") return noop(student);
      if (student.stage === "cleared" && !action.clearedConfirmed) {
        return denied(student, "Confirm before re-flagging a student marked as an Exception.");
      }
      if (student.stage !== "resolved" && student.stage !== "cleared") {
        return denied(student, "Only a Resolved student or a student marked as an Exception can be re-flagged.");
      }
      const statuses = action.statuses?.length ? action.statuses : student.statuses;
      const reflaged: Student = {
        ...stopTimer(student, "flagged"),
        statuses,
        templateStatus: action.templateStatus ?? statuses[0],
        flagCount: student.flagCount + 1,
      };
      delete reflaged.clearedType;
      delete reflaged.clearedNote;
      delete reflaged.removedAt;
      delete reflaged.removedVehicleEarly;
      return applied(reflaged, action.type, { statuses });
    }
  }
}

export function graceWindowEndsAt(
  timerEndsAt: string | undefined,
  messageTouchedAt: string | undefined,
): string | undefined {
  if (!timerEndsAt || !messageTouchedAt) return undefined;
  const timerEnd = new Date(timerEndsAt).getTime();
  const touched = new Date(messageTouchedAt).getTime();
  if (touched < timerEnd - 10_000 || touched > timerEnd) return undefined;
  return new Date(timerEnd + 10_000).toISOString();
}

function timerSeconds(
  settings: SessionSettings,
  key: "prompt1S" | "prompt2S" | "waitingRoomS" | "observeS",
): number {
  return settings.practiceMode ? 20 : settings[key];
}

function startTimer(
  student: Student,
  stage: Stage,
  durationSeconds: number,
  at: string,
): Student {
  return {
    ...student,
    stage,
    timerStartedAt: at,
    timerEndsAt: new Date(new Date(at).getTime() + durationSeconds * 1_000).toISOString(),
  };
}

function stopTimer(student: Student, stage: Stage): Student {
  const updated = { ...student, stage };
  delete updated.timerStartedAt;
  delete updated.timerEndsAt;
  return updated;
}

function clearOutcomeData(student: Student): Student {
  const updated = { ...student };
  delete updated.clearedType;
  delete updated.clearedNote;
  delete updated.removedAt;
  delete updated.removedVehicleEarly;
  return updated;
}

function applied(
  student: Student,
  eventType: string,
  data?: Record<string, unknown>,
): TransitionResult {
  return { kind: "applied", student, event: { type: eventType, data } };
}

function noop(student: Student): TransitionResult {
  return { kind: "noop", student };
}

function denied(student: Student, reason: string): TransitionResult {
  return { kind: "denied", student, reason };
}

function alreadyOrDenied(
  student: Student,
  action: string,
  alreadyStages: Stage[],
): TransitionResult {
  return alreadyStages.includes(student.stage)
    ? noop(student)
    : denied(student, `${action} is not allowed from ${student.stage}.`);
}
