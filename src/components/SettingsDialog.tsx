"use client";

import { useState } from "react";

import type { SessionSettings } from "@/lib/store/model";

type SettingsDialogProps = {
  settings: SessionSettings;
  onClose: () => void;
  onSave: (settings: SessionSettings) => void;
};

export function SettingsDialog({
  settings,
  onClose,
  onSave,
}: SettingsDialogProps) {
  const [draft, setDraft] = useState(settings);

  const updateTimer = (
    key: "prompt1S" | "prompt2S" | "waitingRoomS" | "observeS",
    minutes: number,
  ) => {
    setDraft((current) => ({
      ...current,
      [key]: Math.round(minutes * 60),
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/45 p-4 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="settings-title"
        aria-modal="true"
        role="dialog"
        className="w-full max-w-lg rounded-[16px] border border-border bg-bg p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="settings-title" className="text-xl font-bold text-text">
              Session settings
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Changes apply to new timers in this session.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex size-9 items-center justify-center rounded-full text-xl text-text-muted hover:bg-subtle"
          >
            ×
          </button>
        </div>

        <label className="mt-6 block text-sm font-semibold text-text-2" htmlFor="your-name">
          Your name <span className="font-normal text-text-muted">(optional)</span>
        </label>
        <input
          id="your-name"
          value={draft.yourName ?? ""}
          onChange={(event) =>
            setDraft((current) => ({
              ...current,
              yourName: event.target.value || undefined,
            }))
          }
          className="mt-2 h-11 w-full rounded-[10px] border border-border-strong bg-bg px-3 text-sm text-text outline-none focus:border-accent focus:ring-4 focus:ring-accent-tint"
          placeholder="Used in the session export"
        />

        <div className="mt-5 grid grid-cols-2 gap-4">
          <TimerInput
            id="prompt-1-timer"
            label="Prompt 1 wait"
            seconds={draft.prompt1S}
            disabled={draft.practiceMode}
            onChange={(minutes) => updateTimer("prompt1S", minutes)}
          />
          <TimerInput
            id="prompt-2-timer"
            label="Prompt 2 wait"
            seconds={draft.prompt2S}
            disabled={draft.practiceMode}
            onChange={(minutes) => updateTimer("prompt2S", minutes)}
          />
          <TimerInput
            id="waiting-room-timer"
            label="Waiting room"
            seconds={draft.waitingRoomS}
            disabled={draft.practiceMode}
            onChange={(minutes) => updateTimer("waitingRoomS", minutes)}
          />
          <TimerInput
            id="observe-timer"
            label="Observation"
            seconds={draft.observeS}
            disabled={draft.practiceMode}
            min={2}
            max={3}
            onChange={(minutes) => updateTimer("observeS", minutes)}
          />
        </div>

        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-[12px] border border-border bg-surface p-4">
          <input
            type="checkbox"
            checked={draft.practiceMode}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                practiceMode: event.target.checked,
              }))
            }
            className="mt-0.5 size-4 accent-accent"
          />
          <span>
            <span className="block text-sm font-semibold text-text">Practice mode</span>
            <span className="mt-0.5 block text-xs leading-5 text-text-muted">
              Uses 20-second timers for rehearsing with fake names.
            </span>
          </span>
        </label>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-[9px] border border-border-strong px-4 text-sm font-semibold text-text-2 hover:bg-surface"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="h-10 rounded-[9px] bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-tint"
          >
            Save settings
          </button>
        </div>
      </section>
    </div>
  );
}

type TimerInputProps = {
  id: string;
  label: string;
  seconds: number;
  disabled: boolean;
  min?: number;
  max?: number;
  onChange: (minutes: number) => void;
};

function TimerInput({
  id,
  label,
  seconds,
  disabled,
  min = 1,
  max = 10,
  onChange,
}: TimerInputProps) {
  return (
    <label className="text-sm font-semibold text-text-2" htmlFor={id}>
      {label}
      <span className="relative mt-2 block">
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={1}
          disabled={disabled}
          value={seconds / 60}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-11 w-full rounded-[10px] border border-border-strong bg-bg pl-3 pr-16 font-mono text-sm text-text outline-none focus:border-accent focus:ring-4 focus:ring-accent-tint disabled:cursor-not-allowed disabled:bg-subtle disabled:text-placeholder"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-normal text-text-muted">
          minutes
        </span>
      </span>
    </label>
  );
}
