# Present — Progress

## P0 · Scaffold — complete (2026-09-30)

Built:
- Next.js App Router project with strict TypeScript, Tailwind CSS, ESLint,
  Vitest, and npm scripts for development, production, linting, type checks,
  and tests.
- Present light and dark design tokens plus IBM Plex Sans and IBM Plex Mono.
- Styled local-pilot start screen using the approved Present visual language.
- `SessionStore` interface and a versioned `LocalStorageStore` using
  namespaced keys, current-session tracking, resume behavior, validation, and
  a migration boundary.
- Unit coverage for session save/load, resume, current-session clearing, and
  unsupported schema versions.
- README instructions for building once and running Present in its own browser
  window beside Zoom.

Verification:
- `npm run lint`
- `npm run typecheck`
- `npm test` — 4 tests passed
- `npm run build`
- Production server smoke check — `/` returned HTTP 200 with the Present title
  and start-screen heading.
- Dependency production audit — 0 vulnerabilities.
- Scaffold quality scan — no security findings or high-complexity files.

Decisions:
- Kept the P0 storage API intentionally small and action-shaped
  (`startSession`, load current/by ID, leave current). Later milestones will
  add workflow actions as they become behaviorally defined in code.
- The P0 form is presentational. Start/resume behavior, settings, session end,
  and the second-tab guard remain P1 work as planned.

Deferred:
- All P1–P7 behavior remains in milestone order.

Open questions:
- None for P0.

## P1 · Session start, settings, end — complete (2026-09-30)

Built:
- Functional session start and same-day resume using the Zoom Meeting ID +
  local date composite key, with numeric/space validation and optional roster
  paste.
- CamCheck session shell with meeting/date header, isolated live clock,
  session overview, and the local-window reminder.
- Settings dialog for all four timer lengths, optional staff name, and
  Practice mode. Practice mode leaves configured defaults intact while using
  20-second effective timers and showing the amber PRACTICE badge.
- Cross-tab lease and storage-event sync. A second tab displays "Present is
  open in another tab," disables mutations, and follows updates from the
  owning tab.
- Manual end confirmation, valid `.xlsx` session-summary download, 10-minute
  reopen window, and automatic local-data cleanup.
- Three-hour auto-end check on load/ticks, including the same workbook
  download when the owning window is open.
- Action-shaped store methods and events for settings, end, reopen, delete,
  and expired-session cleanup.

Verification:
- `npm run lint`
- `npm run typecheck`
- `npm test` — store, time, tab-lease, and workbook tests passed
- `npm run build`
- `npm audit` — 0 vulnerabilities (ExcelJS's transitive `uuid` is pinned to
  the patched compatible release through npm overrides).
- Browser walkthrough with fake data: start, optional roster, settings,
  Practice badge/effective timers, refresh persistence, end confirmation,
  and second-tab read-only state.

Decisions:
- The P1 workbook is a valid Excel file containing session-level metadata.
  P7 will replace its contents with the complete per-student export columns.
- The active-tab claim uses a short localStorage heartbeat lease, allowing a
  read-only tab to take over automatically if the owning tab closes or goes
  stale.

Deferred:
- Student quick-add, search, status selection, and the table remain P2.
- Full student export columns remain P7.

Open questions:
- None for P1.

## P2 · Students: search, quick-add, table — complete (2026-09-30)

Built:
- Name utilities for nickname/first-name parsing, case-and-spacing
  normalization that ignores parentheticals, exact duplicate matching, and
  small-edit-distance near matches.
- Keyboard-first quick-add: `/` focuses the field, Enter begins/finishes an
  add, number keys 1–5 toggle multiple statuses, and Escape cancels the add
  state.
- Exact duplicates open the existing student; likely typos show the "Same
  person?" confirmation before a new record can be created.
- Optional pasted-roster suggestions appear as autocomplete choices without
  adding roster-only names to the student list.
- Persistent add-and-flag and rename actions in `SessionStore`, including
  activity events and parsed message names.
- Responsive student table with All, In workflow, Waiting room, Exception, and
  Removed filters; live search; filter counts; urgency ordering; selected-row
  state; and a five-minute New marker.
- Selected-student panel with status/stage context, parsed message name, and
  duplicate-safe name editing.
- Timer isolation: the live header clock and ended-session countdown render
  independently, so tick updates do not rebuild the quick-add workspace or
  steal input focus.

Verification:
- `npm run lint`
- `npm run typecheck`
- `npm test` — name, sorting/filter, storage, tab lease, time, and workbook
  tests passed; a storage test adds 30 fake students.
- Browser walkthrough with fake data: keyboard add with two statuses,
  nickname parsing, exact duplicate reuse, near-match confirmation, `/`
  focus, name editing, and focus retention across multiple live clock ticks.

Decisions:
- Near matches use a conservative edit-distance threshold capped at two edits;
  exact normalized matches are handled separately.
- P2 rows show the upcoming Prompt 1 action as context, but workflow controls
  and transitions remain P3 work.

Deferred:
- Workflow state machine, timers, outcomes, and detailed action controls remain
  P3.

Open questions:
- None for P2.

## P3 · Workflow engine & detail panel — complete (2026-09-30)

Built:
- Pure, typed workflow state machine covering standard and moving-vehicle
  paths, terminal outcomes, idempotent repeats, denied transitions, and
  confirmed re-flagging after an Exception outcome.
- Persistent workflow actions and audit events in `SessionStore`; Exception
  events deliberately omit the selected exception type and any sensitive
  detail beyond the optional staff-authored note.
- Practice-mode timer substitution, stage countdowns, red overdue `+m:ss`
  displays, and the visible 10-second message-interaction grace window.
- Responsive detail workflow with a path-aware step tracker, stage-specific
  primary action, Resolved, Mark exception, standard removal, and moving-vehicle
  Remove now (safety).
- Exception reason and optional note form with the required warning not to
  enter medical or disability details.
- Contextual primary action and isolated timer in every student table row so
  countdown ticks do not rebuild the quick-add workspace.

Verification:
- `npm run lint`
- `npm run typecheck`
- `npm test` — 38 tests across seven files, including every workflow
  transition row, denied and repeated actions, vehicle rules, re-flag paths,
  practice timers, grace timing, and persistent event behavior.
- `npm run build`
- `npm audit --audit-level=high` — 0 vulnerabilities.
- Browser walkthrough with fake data: standard removal, standard resolution,
  resolved-to-re-flag, Exception outcome with a non-medical note, and early
  moving-vehicle safety removal. The vehicle tracker hid Waiting room and
  Return as specified.

Decisions:
- The P3 message surface is a focusable placeholder so the grace-window
  behavior is wired now; exact templates, copying, and sent controls remain
  P4.
- Re-flagging keeps the student's existing statuses and begins again at
  Flagged, making Prompt 1 the next action.

Deferred:
- Exact message templates, copy/sent interactions, quick replies, and browser
  notification delivery remain P4 and P5.

Open questions:
- None for P3.

## P4 · Messages — complete (2026-09-30)

Built:
- Immutable official message constants copied from the spec with emoji,
  bullet formatting, paragraph spacing, and source line breaks preserved.
- Pure builders for every Prompt 1 status, standard and moving-vehicle Prompt
  2, move notice, waiting-room group message, return message, and removal.
  Distracted deliberately uses the Out of frame template.
- `:XX` deadline generation from absolute transition times, rounded up to the
  next minute with hour rollover, plus an editable highlighted deadline chip
  that updates the current message draft.
- Editable per-copy message drafts that reset from the immutable template on
  stage/template/message changes.
- Clipboard copying through `navigator.clipboard.writeText` with a selected
  hidden-text fallback, visible copy success/failure feedback, and no network
  transmission.
- Multi-status template picker with Moving vehicle as the default whenever it
  is one of the active statuses.
- Prompt 1 staff guidance using the session waiting-room duration, extendable
  quick-reply menu, return/removal message switch, and waiting-room group
  message using the latest re-admit timestamp.

Verification:
- `npm run lint`
- `npm run typecheck`
- `npm test` — 41 tests across eight files. Inline snapshots cover every
  official template and quick reply; deadline tests include
  `7:58:30 + 3:00 → :02`.
- `npm run build`
- `npm audit --audit-level=high` — 0 vulnerabilities.
- Browser walkthrough with fake data: multi-status selection, vehicle-default
  selection, Prompt 1 → Prompt 2 draft reset, editable `:XX`, per-copy edit,
  clipboard contents, quick-reply copy, latest-deadline group message, return
  message, and removal message.

Decisions:
- A returned student can switch between the immediate return message and the
  eventual removal message without changing workflow state.
- Message copying records only the P3 grace-window interaction in component
  state. Persistent copy/sent audit behavior was not added because the Phase
  0 data model and P4 plan do not require it.

Deferred:
- Timed alerts, sound, toasts, and title badges remain P5.
- Waiting-room bulk controls and removal-log copying remain P6.

Open questions:
- None for P4.

Post-milestone adjustment (2026-09-30):
- At the owner's direction, removed all 90-minute attendance/marked-present
  language from the stepped-away and exemption quick replies. This intentional
  copy change supersedes those final lines in `SPEC.md` for the pilot.

## P5 · Alerts — complete (2026-10-01)

Built:
- Pure, typed alert evaluation for Prompt 1, Prompt 2, waiting-room movement,
  waiting-room messaging, admit-back, return, decision, and removal events.
- Stable per-student/per-flag alert IDs persisted in the local session so
  fired alerts do not repeat after a refresh.
- A three-toast display queue with overflow promotion and grouped simultaneous
  admit-back alerts.
- A one-second Web Worker ticker plus focus catch-up evaluation so timers and
  alerts continue while Present is in a background window.
- Six-second action toasts with View and Dismiss controls, an action-needed
  document-title count, and an explicit user-enabled soft sound alert.
- The existing 10-second message-interaction grace window is respected before
  an admit-due alert is raised.

Verification:
- `npm run lint`
- `npm run typecheck`
- `npm test` — 64 tests across ten files, including alert thresholds, stable
  IDs, deduplication, grace timing, grouping, queue limits, and promotion.
- `npm run build`
- `npm audit --audit-level=high` — 0 vulnerabilities.
- Live Practice-mode browser walkthrough with fake students: sound enablement,
  Prompt 1 camera suffix, Prompt 2 and waiting-room warnings, background
  admit-back expiry, grouped manager alert, return/decision alerts, removal
  confirmation, title counts, refresh deduplication, and a clean browser
  console.

Decisions:
- Sound remains off after a page reload until the user enables it again, in
  line with browser audio-permission requirements.
- Toasts auto-dismiss after six seconds, while their fired IDs remain stored
  so a refresh cannot replay old alerts.

Deferred:
- Waiting-room bulk controls and removal-log copying remain P6.

Open questions:
- None for P5.

Post-milestone UI adjustment (2026-10-01):
- Changed the Prompt 1 and Prompt 2 confirmation actions from "Send" to
  "Sent" so the buttons record an action that already happened in Zoom.
- Made each student quick-reply message editable before copying while keeping
  the official template constants unchanged.
- Made In workflow the default student filter, added flag reasons to compact
  student rows, and styled End session as a red destructive action.
- Added live time remaining to compact student rows and moved the meeting ID,
  session date, and current clock into an accessible Session details
  disclosure in the header.
- Replaced the full-width sound status banner with a compact header toggle
  that turns green when enabled and exposes its state through hover and
  accessibility text. Added a dedicated Resolved student filter and count.
- Added a distinct deduplicated 10-second alert for every timed workflow
  transition. Overdue student rows now pulse red to draw staff attention,
  while respecting the user's reduced-motion preference.

## P6 · Waiting room queue & removal log — complete (2026-10-01)

Built:
- Persistent `SessionStore.applyActions` batch boundary with idempotent
  workflow transitions, one event per applied student, and synchronized timer
  start timestamps.
- Waiting-room operations card with a ready-to-move selection list, bulk
  move, each waiting student's reason, local admit time, live countdown,
  individual Mark admitted, and bulk admit.
- Shared waiting-room message copying based on the latest selected queue
  deadline; copying applies the existing message-interaction grace window to
  every student currently waiting.
- Removal log with chronological, ET-formatted delivery-thread lines,
  per-student Copy for Slack thread controls, and Copy all.

Verification:
- `npm run lint`
- `npm run typecheck`
- `npm test` — 67 tests across eleven files. The P6 acceptance test bulk
  admits three fake students, records three admitted events, and starts three
  synchronized observation timers.
- `npm run build`
- `npm audit --audit-level=high` — 0 vulnerabilities.
- Live browser walkthrough with fake students: batch move of three students,
  matching admit times and countdowns, shared message copy, batch admit,
  synchronized return timers, ET removal lines, and a clean browser console.

Decisions:
- Bulk move eligibility is limited to standard-path students at Prompt 2;
  moving-vehicle cases remain on their safety-removal path.
- Waiting-room admit times use the operator's local time because they guide a
  live Zoom action; removal-log lines use Eastern Time exactly as specified.

Deferred:
- Final export rehearsal, dark theme, and the accessibility pass remain P7.

Open questions:
- None for P6.

Post-milestone UI adjustment (2026-10-01):
- Moved the waiting-room queue and removal log after the selected-student
  detail card in the page reading order. Both operation cards now start
  collapsed and expand independently while keeping their counts and copy
  actions available in the compact headers.
- Changed the product term **Cleared** to **Exception** to distinguish an
  approved accommodation or permitted situation from **Resolved**, which
  means the student corrected the flagged issue. Existing `cleared`-named
  persistence fields remain legacy internal identifiers until a deliberate
  code/schema migration; all user-facing copy must use Exception.
- Made the numbered progress tracker an editable correction control. Selecting
  another step now requires confirmation, preserves the original event
  history, records a `stage_corrected` audit event, and starts a fresh timer
  for timed stages without fabricating prompt-sent timestamps. Outcome offers
  Resolved, Exception, or Removed; moving-vehicle cases continue to omit the
  waiting-room steps. Workflow and persistence coverage increased to 71 tests.
- Fixed reopened sessions immediately auto-ending after their original
  three-hour deadline. New sessions persist an explicit auto-end deadline;
  every successful reopen extends that deadline by exactly one hour while
  preserving the original start time. Older saved sessions derive their
  initial deadline from `startedAt`, so no storage migration is required.
  Lifecycle coverage increased to 72 tests.

## P7 · Export & rehearsal — complete (2026-10-01)

Built:
- Replaced the stub workbook with a formatted per-student Session Report. Its
  first ten columns exactly match the approved staff spreadsheet: Session
  Date, Student Name, Reason, TF, both check-in values and ET timestamps,
  Handoff Status, and TF Notes.
- Export derives check-in timestamps from actual prompt events, so progress
  corrections never fabricate a sent message. Additional audit columns cover
  flag count, waiting-room and return timestamps, removal time, moving-vehicle
  early exit, and Exception Y/N.
- Kept exception categories out of the workbook. The final result is exported
  as Exception and may include the optional staff note, but never the internal
  accommodation type.
- Added a persistent light/dark theme toggle using the existing semantic color
  tokens, with the preference applied before hydration to avoid a theme flash.
- Completed the accessibility pass with native student-row buttons, global
  visible keyboard focus, a skip link, live status announcements, labels, and
  reduced-motion handling.
- Added a Chrome-based Playwright practice rehearsal that starts a session,
  enables Practice mode, adds a fake student, completes both prompts and the
  waiting-room/return path, resolves the student, ends the session, downloads
  the workbook, and verifies its headers and student row.
- Added the README **Rehearse before class** checklist and the `test:e2e`
  command.

Verification:
- `npm test` — 75 tests across eleven files, including workbook schema,
  daylight/standard Eastern Time, Exception privacy, and corrected-stage
  prompt integrity.
- `npm run lint`
- `npm run typecheck`
- `npm run build`
- `npm run test:e2e` — full practice flow and downloaded `.xlsx` inspection.
- Dark-theme persistence is covered in the browser rehearsal.

Decisions:
- Check-in cells use **Sent** / **Not sent** for glanceable confirmation; a
  timestamp is populated only when the matching prompt event exists.
- Session Date remains the session's `YYYY-MM-DD` key so opening the workbook
  in another timezone cannot shift the class date.
- The required ten staff columns stay first; audit-only fields follow them.

Deferred:
- None. Phase 0 milestones P0–P7 are complete.

Open questions:
- None for P7.

Post-milestone polish (2026-10-04):
- Quick-add now accepts one flag reason per student at a time. Number keys and
  status chips replace the current choice rather than accumulating multiple
  choices; persisted `statuses` remains an array for compatibility with
  existing local pilot sessions.
- The quick-add field keeps its accessible outer focus ring without showing a
  second inner outline.
