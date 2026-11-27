"use client";

import { useState } from "react";

import { copyChatText } from "@/lib/clipboard";
import {
  buildMoveNotice,
  buildPrompt1,
  buildPrompt2,
  buildRemovalMessage,
  buildReturnMessage,
  buildWaitingRoomMessage,
  deadlineMark,
  effectiveTimerSeconds,
  formatMinuteMark,
  type MessageKind,
} from "@/lib/messages/build";
import { QUICK_REPLIES } from "@/lib/messages/templates";
import type {
  SessionSettings,
  Student,
  StudentStatus,
} from "@/lib/store/model";

type MessageCardProps = {
  student: Student;
  students: Student[];
  settings: SessionSettings;
  templateStatus: StudentStatus;
  onInteraction: () => void;
};

export function MessageCard({
  student,
  students,
  settings,
  templateStatus,
  onInteraction,
}: MessageCardProps) {
  const defaultKind = kindForStudent(student);
  const [kind, setKind] = useState<MessageKind>(defaultKind);
  const choices = messageChoices(student, defaultKind);

  return (
    <div className="space-y-3">
      {choices.length > 1 && (
        <div className="flex gap-1 rounded-[8px] bg-subtle p-1" role="group" aria-label="Message type">
          {choices.map((choice) => (
            <button
              key={choice.kind}
              type="button"
              onClick={() => setKind(choice.kind)}
              aria-pressed={kind === choice.kind}
              className={`flex-1 rounded-[6px] px-2 py-1.5 text-xs font-semibold ${kind === choice.kind ? "bg-bg text-text shadow-sm" : "text-text-muted"}`}
            >
              {choice.label}
            </button>
          ))}
        </div>
      )}
      <EditableMessage
        key={`${student.id}:${student.stage}:${templateStatus}:${kind}`}
        title={messageTitle(kind)}
        initial={buildMessage(kind, student, students, settings, templateStatus)}
        hint={kind === "prompt1" ? promptOneHint(settings.waitingRoomS) : undefined}
        onInteraction={onInteraction}
      />
      {isActive(student) && (
        <QuickReplies onInteraction={onInteraction} />
      )}
    </div>
  );
}

function EditableMessage({
  title,
  initial,
  hint,
  onInteraction,
}: {
  title: string;
  initial: string;
  hint?: string;
  onInteraction: () => void;
}) {
  const initialMark = initial.match(/:\d{2}/)?.[0];
  const [draft, setDraft] = useState(initial);
  const [mark, setMark] = useState(initialMark ?? "");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const changeMark = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(-2);
    const nextMark = `:${digits.padStart(2, "0")}`;
    setMark(nextMark);
    setDraft((current) => current.replace(/:\d{2}/g, nextMark));
  };

  const copy = async () => {
    onInteraction();
    const copied = await copyChatText(draft);
    setCopyState(copied ? "copied" : "failed");
  };

  return (
    <section className="rounded-[12px] border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">Message</p>
          <h3 className="mt-0.5 text-sm font-semibold text-text">{title} · ready to copy</h3>
        </div>
        {initialMark && (
          <label className="flex items-center gap-1.5 text-xs font-semibold text-text-muted">
            Deadline
            <input
              aria-label="Deadline minute mark"
              value={mark}
              onFocus={onInteraction}
              onChange={(event) => changeMark(event.target.value)}
              className="h-8 w-14 rounded-[7px] border border-status-amber bg-status-amber-bg text-center font-mono font-semibold text-status-amber outline-none focus:ring-2 focus:ring-status-amber/20"
            />
          </label>
        )}
      </div>
      <textarea
        aria-label={`${title} message`}
        value={draft}
        onFocus={onInteraction}
        onChange={(event) => {
          setDraft(event.target.value);
          setCopyState("idle");
        }}
        rows={Math.min(12, Math.max(5, draft.split("\n").length + 2))}
        className="mt-3 w-full resize-y rounded-[8px] border border-border bg-bg p-3 text-sm leading-5 text-text outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
      />
      <div className="mt-3 flex items-center gap-3">
        <button type="button" onClick={() => void copy()} className="h-10 rounded-[8px] bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover">
          {copyState === "copied" ? "Copied" : "Copy only"}
        </button>
        {copyState === "failed" && <span role="alert" className="text-xs font-semibold text-status-red">Copy failed. Select the text and copy manually.</span>}
        {copyState === "copied" && <span role="status" className="text-xs font-semibold text-status-green">Ready to paste into Zoom.</span>}
      </div>
      <details className="mt-2 text-xs leading-5 text-text-muted">
        <summary className="cursor-pointer font-semibold text-accent">About copying and the workflow</summary>
        <p className="mt-1">Copy only leaves the workflow and timer unchanged. Row prompt buttons copy the default message and start the timer.</p>
        {hint && <p className="mt-1">{hint}</p>}
      </details>
    </section>
  );
}

function QuickReplies({ onInteraction }: { onInteraction: () => void }) {
  const [open, setOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      QUICK_REPLIES.map((reply) => [reply.id, reply.message]),
    ),
  );
  return (
    <section className="rounded-[10px] border border-border">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-semibold text-text-2">
        Student replied? Quick replies
        <span aria-hidden="true" className="text-text-muted">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="divide-y divide-border border-t border-border">
          {QUICK_REPLIES.map((reply) => (
            <div key={reply.id} className="space-y-2 p-3">
              <label
                htmlFor={`quick-reply-${reply.id}`}
                className="block text-xs font-semibold text-text-2"
              >
                {reply.label}
              </label>
              <textarea
                id={`quick-reply-${reply.id}`}
                aria-label={`${reply.label} quick reply`}
                value={drafts[reply.id]}
                rows={4}
                onFocus={onInteraction}
                onChange={(event) => {
                  const value = event.target.value;
                  setDrafts((current) => ({
                    ...current,
                    [reply.id]: value,
                  }));
                  setCopiedId(null);
                }}
                className="w-full resize-y rounded-[8px] border border-border bg-bg p-3 text-xs leading-5 text-text outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={async () => {
                    onInteraction();
                    if (await copyChatText(drafts[reply.id])) setCopiedId(reply.id);
                  }}
                  className="shrink-0 rounded-[7px] border border-border px-2.5 py-1.5 text-xs font-semibold text-accent hover:bg-selected-row"
                >
                  {copiedId === reply.id ? "Copied" : "Copy reply"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function buildMessage(
  kind: MessageKind,
  student: Student,
  students: Student[],
  settings: SessionSettings,
  status: StudentStatus,
): string {
  if (kind === "prompt1") return buildPrompt1(status);
  if (kind === "prompt2") {
    const mark = deadlineMark(Date.now(), effectiveTimerSeconds(settings, "prompt2S"));
    return buildPrompt2(student.parsedName, status, mark);
  }
  if (kind === "move") return buildMoveNotice(student.parsedName);
  if (kind === "waiting_room") {
    const latest = students
      .filter((candidate) => candidate.stage === "waiting_room" && candidate.timerEndsAt)
      .map((candidate) => new Date(candidate.timerEndsAt!).getTime())
      .reduce((maximum, value) => Math.max(maximum, value), Number.NEGATIVE_INFINITY);
    return buildWaitingRoomMessage(
      formatMinuteMark(Number.isFinite(latest) ? latest : Date.now()),
    );
  }
  if (kind === "return") {
    const mark = student.timerEndsAt
      ? formatMinuteMark(student.timerEndsAt)
      : deadlineMark(Date.now(), effectiveTimerSeconds(settings, "observeS"));
    return buildReturnMessage(mark);
  }
  return buildRemovalMessage(student.parsedName);
}

function kindForStudent(student: Student): MessageKind {
  if (student.stage === "flagged") return "prompt1";
  if (student.stage === "prompt1_sent") return "prompt2";
  if (student.stage === "prompt2_sent") {
    return student.statuses.includes("moving_vehicle") ? "removal" : "move";
  }
  if (student.stage === "waiting_room") return "waiting_room";
  if (student.stage === "returned") return "return";
  return "removal";
}

function messageChoices(student: Student, defaultKind: MessageKind) {
  if (student.stage === "returned") {
    return [
      { kind: "return" as const, label: "Return message" },
      { kind: "removal" as const, label: "Removal message" },
    ];
  }
  return [{ kind: defaultKind, label: messageTitle(defaultKind) }];
}

function messageTitle(kind: MessageKind): string {
  const labels: Record<MessageKind, string> = {
    prompt1: "Prompt 1",
    prompt2: "Prompt 2",
    move: "Move to waiting room",
    waiting_room: "Waiting room group message",
    return: "Return to main room",
    removal: "Removal",
  };
  return labels[kind];
}

function promptOneHint(waitingRoomSeconds: number): string {
  const minutes = waitingRoomSeconds / 60;
  return `Engineers who aren't able to comply at this time are moved to the waiting room for ${minutes} min. Thereafter they may be invited to exit and join a future session.`;
}

function isActive(student: Student): boolean {
  return ["flagged", "prompt1_sent", "prompt2_sent", "waiting_room", "returned"].includes(student.stage);
}
