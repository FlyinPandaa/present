import type { WorkflowAction } from "./machine";

export const PROMPT_TIMER_DELAY_MS = 5_000;

export type PromptWorkflowAction = Extract<
  WorkflowAction,
  { type: "prompt1_sent" | "prompt2_sent" }
>;

export type PendingPrompt = {
  action: PromptWorkflowAction;
  startsAt: number;
};
