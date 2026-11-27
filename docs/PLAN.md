# Present — Implementation Plan

Two phases:
1. **Phase 0 · Local pilot (build this now).** Single user, runs on the
   owner's laptop, no sign-in, no database server. Used in one or two real
   class sessions. See "Current phase: local pilot" in `docs/SPEC.md`.
2. **Phase 1 · Multi-user (later, after the pilot).** Supabase, auth, roles,
   realtime, Vercel. Outlined at the bottom so Phase 0 code doesn't block it.

Work through the milestones in order. Each milestone ends with its checks
passing (`npm run lint`, `npm run typecheck`, `npm test`) and a short note in
`docs/PROGRESS.md` (what was built, anything deferred, open questions).

**If SPEC and this plan disagree, SPEC wins. If SPEC is silent, choose the
simplest option, note it in `docs/PROGRESS.md`, and keep going.**

---

## Stack & conventions (Phase 0)
- Next.js (App Router) + TypeScript (strict) + Tailwind CSS. `npm`.
  All app pages are client components; no API routes are needed in Phase 0.
- Persistence: `localStorage` behind a `SessionStore` interface
  (`LocalStorageStore`). Versioned JSON schema with a migration hook.
- `exceljs` in the browser for the `.xlsx` download.
- Vitest for unit tests. Playwright for one smoke test (P7).
- Fonts via `next/font/google` (IBM Plex Sans, IBM Plex Mono). They are
  bundled at build time, so the app works without internet once built.
- No UI framework; small hand-built components with Tailwind.

## Suggested structure
```
src/
  app/
    page.tsx                  start / resume session (Zoom Meeting ID)
    camcheck/page.tsx         the main screen
  components/                 Header, SearchBar, StudentTable, DetailPanel,
                              WaitingRoomCard, RemovalLog, Toasts, SettingsDialog
  lib/
    store/SessionStore.ts     interface
    store/localStorageStore.ts
    names.ts                  parse first name / nickname, normalize, near-match
    time.ts                   :XX computation, ET formatting, countdowns
    messages/templates.ts     official templates (verbatim from SPEC)
    messages/build.ts         assemble a message for a student + stage
    workflow/machine.ts       stages, allowed actions, transitions
    alerts/ticker.worker.ts   Web Worker tick loop
    export/xlsx.ts            workbook builder
```

## Data shape (one JSON document per session in localStorage)
```ts
type Stage = 'flagged' | 'prompt1_sent' | 'prompt2_sent' | 'waiting_room'
  | 'returned' | 'resolved' | 'cleared' | 'removed';

type Session = {
  schemaVersion: 1;
  id: string;                    // `${meetingId}_${YYYY-MM-DD}`
  meetingId: string; date: string; startedAt: string;
  endedAt?: string; endReason?: 'manual' | 'auto';
  settings: { prompt1S: 180; prompt2S: 180; waitingRoomS: 180; observeS: 120;
              practiceMode: boolean; yourName?: string };
  rosterNames: string[];         // optional paste, autocomplete only
  students: Student[];
  events: Event[];               // activity log + export source
  firedAlerts: string[];         // `${studentId}:${stage}:${alertKind}` so alerts fire once
};

type Student = {
  id: string; displayName: string; parsedName: string; normalizedName: string;
  statuses: string[]; templateStatus?: string; stage: Stage;
  timerStartedAt?: string; timerEndsAt?: string; flagCount: number;
  clearedType?: 'ada' | 'two_devices' | 'stationary_vehicle'; clearedNote?: string;
  removedAt?: string; removedVehicleEarly?: boolean; createdAt: string;
};

type Event = { id: string; studentId?: string; type: string; at: string; data?: object };
```
- **Product terminology:** the user-facing outcome is **Exception**, not
  Cleared. The existing Phase 0 persistence identifiers (`cleared`,
  `clearedType`, `clearedNote`, and the `clear` action) are legacy internal
  names only; UI copy, accessibility labels, documentation, and exports MUST
  say Exception. They may remain internal until a deliberate schema migration.
- All times are ISO UTC strings. `timerEndsAt` is computed once at the
  transition and stored; the UI derives remaining time from it.
- Keep keys namespaced (`present:session:<id>`, `present:current`).
- The `SessionStore` API should be action-shaped (`applyAction(studentId,
  action, payload)`, `addStudent`, `endSession`, …), not raw setters, so the
  Phase 1 Supabase version can map each call to a server function.

## Workflow rules (`lib/workflow/machine.ts`, pure functions, fully tested)
| Action | From | To | Timer set |
|---|---|---|---|
| add + flag (statuses) | new, or `resolved` | `flagged` (flagCount +1) | none, due now |
| re-flag Exception | `cleared` | `flagged` (after "already marked Exception" confirm) | none |
| prompt1_sent | `flagged` | `prompt1_sent` | prompt1S |
| prompt2_sent | `prompt1_sent` | `prompt2_sent` | prompt2S |
| moved_to_wr | `prompt2_sent` (not vehicle) | `waiting_room` | waitingRoomS |
| admitted | `waiting_room` | `returned` | cleared |
| return_message_sent | `returned` | `returned` | observeS |
| resolve | any active stage | `resolved` | cleared |
| mark Exception (type, note) | any active stage or new | `cleared` | cleared |
| remove | `returned`; or `prompt2_sent` if vehicle | `removed` | cleared |
| remove_now_safety | any active stage, vehicle only | `removed` (`removedVehicleEarly`) | cleared |

Active = flagged, prompt1_sent, prompt2_sent, waiting_room, returned.
Repeating an action that already happened is a no-op (idempotent). A re-flag
after `resolved` starts again at Prompt 1. Practice mode replaces every timer
length with 20 seconds.

---

## Phase 0 milestones

### P0 · Scaffold
Next.js + TS + Tailwind + ESLint + Vitest; `.gitignore`; fonts; design
tokens from `docs/design/DESIGN.md` as Tailwind theme colors (light + dark);
`SessionStore` interface + `LocalStorageStore` with tests (save, load,
schema version); README with "Run it for class" steps:
`npm install` → `npm run build` → `npm start` → open
`http://localhost:3000` in its own window beside Zoom.
**Done when:** the start screen renders in the Present style and all checks
pass.

### P1 · Session start, settings, end
Start screen: Zoom Meeting ID input, today's date shown, "Start" (or
"Resume" if today's session for that ID exists); optional roster paste.
Header per DESIGN.md (no user/partner names; show a PRACTICE badge when
practice mode is on). Settings dialog (four timers, your name, practice
mode). "Open in another tab" guard. End session → confirm → download
`.xlsx` (stub file until P7 is fine) → 10-minute "Reopen" banner → clear.
Auto-end after 3 hours. Each successful reopen adds exactly 1 hour to the
persisted auto-end deadline while preserving the original `startedAt` value.
**Done when:** start, refresh (state survives), end, reopen, and clear all
work; a second tab shows the read-only warning.

### P2 · Students: search, quick-add, table
`lib/names.ts` (nickname in parentheses, else first name; normalize; near
match by small edit distance, ignoring the parenthetical) with unit tests.
Search bar: filters as you type, Enter adds (duplicate → open existing row;
near-match → "Same person?"), `/` focuses it, number keys 1–5 choose one
status, Enter confirms, Esc cancels. Edit name. Student table with filter
tabs (All, In workflow, Waiting room, Exception, Removed — "Mine" is dropped in
the pilot), counts, urgency sort, "New" meta for 5 minutes after adding.
Selecting a row fills the detail panel; empty states per DESIGN.md.
**Done when:** adding 30 fake students stays fast, and typing in the search
bar never loses focus while timers tick.

### P3 · Workflow engine & detail panel
`machine.ts` with a unit test for every table row (allowed, denied, repeat
no-op, vehicle path, re-flag after resolve and after Exception). Detail panel:
step tracker (vehicle path hides Waiting room and Return), countdown,
overdue as "+m:ss" in red, the stage's action buttons, Resolved, Mark exception
(type + optional note with the "no medical details" helper text), Remove /
Remove now (safety). One primary action button per row in the table.
Progress steps are keyboard-accessible buttons for editable sessions. Choosing
a different step requires confirmation, records `stage_corrected` without
fabricating prompt-sent events, preserves prior history, and restarts the
selected step's timer from the correction time. Outcome opens a choice of
Resolved, Exception, or Removed; vehicle cases omit Waiting room and Return.
10-second grace window: if the user copied or focused this student's
message within the last 10 seconds when a timer hits, delay that alert 10
seconds with a visible countdown.
**Done when:** fake students can be taken through every path: standard →
removed, standard → resolved, vehicle → removed early, Exception, and
resolved → re-flagged → starts at Prompt 1.

### P4 · Messages
`messages/templates.ts` with the **exact** text from SPEC (emoji and line
breaks preserved). `build.ts` for Prompt 1, Prompt 2 (opening + repeated
initial prompt + standard or vehicle ending), move notice, waiting room
(group), return, removal. Distracted uses Out of frame. `:XX` = minute of
(transition time + timer length), rounded up to the next minute, as `:07`;
the group waiting room message uses the latest re-admit time. Editable `:XX`
chip and per-copy edits. Staff hint under Prompt 1 with the session's waiting
room minutes. Quick replies menu. Copy with
`navigator.clipboard.writeText` and a select-text fallback.
**Done when:** unit tests snapshot every message for a sample student, and
the `:XX` math is tested, including rollover (7:58:30 + 3:00 → `:02`).

### P5 · Alerts
"Enable sound alerts" button (required browser gesture) and a "sound is off"
warning. Web Worker ticker (1s) posting ticks to the page; the page checks
due items against stored timestamps. Toasts (max 3, 6s, "View" selects the
student), soft ping, tab title `(N) Present — Action Needed`. Fire the union
of the staff and manager alert tables in SPEC, each once per student per
stage (tracked in `firedAlerts`, so a refresh doesn't repeat them). On
window refocus, immediately surface anything that became due. In-app hint:
"Keep Present in its own window beside Zoom."
**Done when:** in practice mode, every alert fires on time with the window
in the background (not minimized) and doesn't repeat after refresh.

### P6 · Waiting room queue & removal log
Waiting room card: each waiting student with reason, admit time, countdown;
"Copy waiting room message"; "Mark admitted"; checkboxes for bulk move/admit.
Removal log: a per-student Slack report with the reason; first/second
check-in, waiting-room, return/final-reminder, and removal timestamps; plus a
reminder to attach the camera screenshot in Slack. Include per-line copy and
"Copy all".
**Done when:** bulk-admitting 3 students records 3 events; sending the return
message starts each student's observation timer.

### P7 · Export & rehearsal
`export/xlsx.ts` with the columns in SPEC. The first ten columns use the exact
staff-facing order: Session Date, Student Name, Reason, TF, 1st Check-in,
1st Check-in Timestamp, 2nd Check-in, 2nd Check-in Timestamp, Handoff Status,
and TF Notes. Timestamps are ET; the TF value is the "Your name" setting or
blank; no exception type is exported; and the total time-in-session column is
omitted. Additional audit columns may follow the required ten. File name:
`present_<meetingId>_<YYYY-MM-DD>.xlsx`. Dark theme toggle. Accessibility
pass (real buttons and labels, focus rings, `aria-live` toasts,
`prefers-reduced-motion`). Playwright smoke test with fake names in practice
mode: start session → add student → Prompt 1 → Prompt 2 → waiting room →
admit → resolve → end → file downloads. README "Rehearse before class"
checklist.
**Done when:** a full practice run produces a correct `.xlsx`, and the
smoke test passes.

## Phase 0 out of scope
Auth, roles, Supabase, realtime, Vercel, scheduled jobs, Session Exports
page, plus everything under Non-goals in SPEC (Zoom API, Breakout page, Slack
integration, screenshot import, in-app chat, cross-session analytics,
automatic camera detection, any action inside Zoom).

## Stop and ask the owner before
- Adding any backend, cloud service, account, or deployment.
- Putting real student names anywhere in code, tests, fixtures, or docs.
- Changing a decided behavior in SPEC (timers, templates, workflow).
- Committing or pushing.

---

## Phase 1 · Multi-user (after the pilot; do not start yet)
Kept here so Phase 0 is built to allow it. Details are in SPEC sections for
Authentication & roles, Session lifecycle, Confirmed tech stack, and
Excel export.
- Supabase project; SQL migrations; `profiles`, `sessions`, `roster_names`,
  `students`, `events` tables; row-level security (no access for
  `tech_fellow` or no role; read for observer; act for lieutenant/manager).
- A `SupabaseStore` implementing `SessionStore`, with an
  `apply_action` `SECURITY DEFINER` function doing each transition atomically
  and idempotently, plus claiming, take-over, and conflict messages.
- Realtime sync between the TFM and LTF; stale-connection banner.
- Google OAuth restricted to `@codepath.org` (magic link fallback);
  `ALLOWED_EMAIL_DOMAIN`, `DEV_ALLOWED_EMAILS`, `MANAGER_EMAILS`; Staff page.
- Owner column (initials), "Mine" filter, manager-only bulk actions.
- Server-side export to a private Storage bucket, Session Exports page,
  cleanup after export; `/api/cron/sessions` driven by Supabase `pg_cron` +
  `pg_net` every 5 minutes, protected by `CRON_SECRET`.
- Vercel deployment. Raise the Supabase + Vercel vendor question with
  CodePath before any real student data goes to the cloud.
