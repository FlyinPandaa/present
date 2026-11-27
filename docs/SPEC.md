# Present — Project Spec

## What this is
A workflow tool for CodePath staff. During the first hour of class, Lieutenant Tech Fellows (LTFs) and Tech Fellow
Managers (TFMs) "cam parse": they watch the Zoom session of 100–200+ students
and flag anyone who isn't meeting engagement standards (off camera, out of
frame, calling in from a phone, in a moving vehicle, distracted). Staff **quick-add** a flagged
student to Present by typing their name. Present runs CodePath's **Re-Engagement
Workflow** for those students. It tracks timing, hands staff the right message
at each step, and records what happened (prompts, waiting room moves,
readmission, removal). A Breakout page for the second hour is planned for a
future phase (see Breakout page (future phase)).

**Present never acts in Zoom itself.** Staff prompt, move to the waiting room,
admit, and remove students in Zoom, then click to record the step in Present.
A human always makes the call.

## Current phase: local pilot (overrides the rest of this spec)
The first build is a **local, single-user pilot** for the owner to try in one
or two real class sessions before anything is deployed. Where this section
conflicts with anything below, **this section wins**. Everything below that
isn't listed here as deferred still applies (workflow, timers, messages,
quick replies, exceptions, vehicle path, waiting room queue, removal log,
export, design).

**In the pilot**
- **Runs only on the owner's laptop** (`localhost`). No Vercel, no hosting.
- **One user, no sign-in.** The owner is the only person using it. No auth,
  no roles, no Staff page, no no-access screen.
- **No backend database.** Session data lives in the browser's
  `localStorage` on that laptop (small data: a few dozen students). This
  replaces Supabase for the pilot. It must survive a page refresh or browser
  restart. The "no localStorage for shared data" rule below applies to the
  multi-user phase, not the pilot.
- **Data layer behind an interface** (`SessionStore`) with a
  `LocalStorageStore` implementation, so a Supabase version can replace it in
  the next phase without rewriting the UI.
- **One tab at a time:** if Present is opened in a second tab, show "Present
  is open in another tab" and make the second tab read-only (use the
  `storage` event to stay in sync).
- **Everything is yours:** every flagged student is claimed by the user, so
  hide the Owner column and initials. The user gets **every** alert from both
  the staff and manager notification tables, and can use bulk waiting room
  actions.
- **Settings** (dialog): the four timer lengths, an optional "Your name"
  (used in the export's staff column), and a **Practice mode** toggle that
  sets every timer to 20 seconds and shows a "PRACTICE" badge, for rehearsing
  with fake names before class.
- **Session start:** enter the Zoom Meeting ID; today's date is added. Resume
  automatically if today's session for that ID exists. Optional roster paste
  stays.
- **Session end:** "End session" (confirm) immediately **downloads the
  `.xlsx`** to the laptop (generated in the browser with `exceljs`). The data
  stays for **10 minutes** with a "Reopen" option (reopening and ending again
  downloads a fresh file), then is cleared from `localStorage`. Every
  successful reopen extends the session's existing auto-end deadline by
  exactly **1 hour** without changing the original session start time. Auto-end
  after 3 hours, plus any reopen extensions, is checked on load and on each tick. There is no Session
  Exports page in the pilot. The downloaded file is the record.
- **Timers in a background window:** browsers slow timers in hidden tabs
  (Chrome can delay them to once a minute), which would make alerts late.
  Drive the alert/tick loop from a **Web Worker** and always compute from
  stored timestamps. Tell the user in the app and README to **run Present in
  its own browser window beside Zoom**, not as a hidden tab. On refocus,
  immediately show anything that became due.

**Deferred to the next phase (multi-user):** Supabase, realtime sync between
staff, Google/magic-link auth, roles and the Staff page, claiming between
people, Vercel deployment, scheduled jobs (`pg_cron`), the Session Exports
page, and server-side export. Their sections below stay as the plan for that
phase.

## App structure
One Next.js app. The MVP has one main page per session (Zoom meeting ID +
date):
- **CamCheck** (`/camcheck`): quick-add, student list, status flagging, the Re-Engagement
  Workflow pipeline, timers, the waiting room queue, and the removal log.
- Supporting screens: sign in, no access, start/join session, Staff
  (managers), Session Exports (managers).

Keep routing and navigation ready for more pages (e.g. `/breakout` later),
but do not build or link the Breakout page in the MVP.

## Confirmed tech stack
- **Next.js**: single codebase for UI and backend (API routes for server
  work like export generation). No separate backend service.
- **Supabase**: hosted Postgres + Auth + Storage + realtime subscriptions.
  Session state, student list, flag history, and timer timestamps all live
  here. Realtime pushes updates to every connected staff member without
  polling.
- **Vercel**: hosting. All secrets live as Vercel environment variables, never
  exposed to the browser.
- **Scheduled jobs**: Vercel's free (Hobby) plan only runs cron jobs once a
  day, which is too slow for auto-end and the 10-minute export delay (verify
  current Vercel limits). Instead, **Supabase `pg_cron` + `pg_net` calls a
  protected Next.js route (`/api/cron/sessions`, checked against
  `CRON_SECRET`) every 5 minutes.** That route auto-ends stale sessions and
  exports sessions that ended 10+ minutes ago. The same checks also run
  opportunistically whenever a manager loads the app, as a backup.
- **Tailwind CSS**: light/dark theme support without parallel stylesheets.
- **Excel**: generate `.xlsx` server-side with `exceljs`.

**MVP has no Zoom API integration.** See Adding students (Quick-add) and Zoom
integration (phase 2).

Do not reintroduce `window.storage` or `localStorage` for shared session
data. localStorage is only
acceptable for the per-user theme preference.

## Authentication & roles

### Provider
Supabase Auth with **Google OAuth restricted to `@codepath.org`** domain.
Fallback if CodePath's Google Workspace requires admin approval for third-party
OAuth: **Supabase magic link email auth** (user enters @codepath.org email,
receives one-click login link — no Google Workspace dependency).

### Role model
Stored as a `role` field in Supabase: `observer`, `tech_fellow`, `lieutenant`,
`manager`.

| Organizational Title | App Role | Cam parsing? |
|---|---|---|
| Instructor | `observer` | No (read-only) |
| Tech Fellow (TF) | `tech_fellow` | No access during the pilot |
| Lieutenant Tech Fellow (LTF) | `lieutenant` | Yes |
| Tech Fellow Manager (TFM) / Floor Lead | `manager` | Yes |
| IPM (Instructional Program Manager) | `manager` | Yes |
| Operations | `manager` | Yes |

**`observer`**: Read-only. Can view the roster and session state. Cannot flag
students or change any state.

**`tech_fellow`**: **No access to Present during the pilot.** Regular TFs
report students through the Slack thread instead. Keep the role defined (so it
can be switched on later as read-only), but a user with this role, or with no
role, sees a "You don't have access to Present" screen after signing in and
never loads student names.

**Current semester (pilot):** CodePath is testing a model where **exactly one
TFM and one LTF cam parse each session**. Regular TFs do not cam parse and
don't use Present. Design for a two-person cam-parsing team (plus occasional
IPM/Operations/Instructor viewers), but keep roles and claiming working for
larger teams in case CodePath changes the model after the pilot.

**Terminology:** CodePath's workflow doc mentions a "delegated TF / Floor
Lead." The delegated TF is now called the **Lieutenant TF (LTF)**, and the
Floor Lead is usually the TFM. There is no separate Floor Lead role or
per-session delegation in Present. Managers assign the `lieutenant` role.

**`lieutenant`**: Runs the Re-Engagement Workflow. Can flag and claim
students, copy message templates, record every workflow step (prompts,
waiting room move, admit, removal), mark students as Exception or Resolved, and
change timer settings. Receives notifications for students they've claimed.

**`manager`**: Everything `lieutenant` can do, plus: starts/manages sessions,
assigns roles on the Staff page, does bulk waiting room actions, changes
timer defaults, accesses Session Exports,
and can act on any student regardless of who claimed them.

### Google OAuth caveat
Do not assume the Google Workspace OAuth path works without verifying that
CodePath's admin settings allow third-party OAuth apps. If blocked, fall
through to magic link.

### Assigning roles
- New sign-ins get a `profiles` row with **no role** and see the "You don't
  have access to Present" screen.
- **Bootstrap:** emails listed in the `MANAGER_EMAILS` environment variable
  (comma-separated) get the `manager` role automatically on first sign-in.
- Managers assign or remove the `lieutenant` and `observer` roles (and
  promote other managers) on a simple **Staff** page.

## Session lifecycle

### Session identifier
**Composite key: `meeting_id + date`** (`YYYY-MM-DD`). The Zoom Meeting ID is
used directly as the session identifier — no separate session code generated by
the app. CodePath uses recurring Zoom meetings (same meeting ID each week), so
the date component is required to distinguish sessions. Never store or query by
`meeting_id` alone.

### Starting a session
1. Any `manager`-role user opens the app and enters the Zoom Meeting ID.
2. The app creates a session record in Supabase keyed by `meeting_id + date`.
   The Meeting ID is just typed in as a label; the MVP does not connect to
   Zoom.
3. Optionally, the manager pastes the class roster (see Optional roster
   paste) so names autocomplete during quick-add.
4. Other staff sign in and enter the Zoom Meeting ID to access the session.

### Resuming a session
If a staff member closes or refreshes the page, the session persists in
Supabase. Re-entering the Zoom Meeting ID within the same date resumes the
session with all roster state, flag history, and timer states intact. Timer
state is stored as absolute UTC timestamps, so countdowns resume correctly
after a refresh.

### Ending a session
Without Zoom's "meeting ended" signal, sessions end one of two ways:
- **Manual:** a manager clicks **End session** (with a confirm step).
- **Auto-end fallback:** if nobody ends it, the scheduled job (see Confirmed
  tech stack) ends the session **3 hours after it was started**, so a
  forgotten session still gets exported and cleared.

Then:
- **10 minutes** after ending, the server generates the Excel export and
  stores it in Supabase Storage (see Excel export). The delay gives staff time
  to finish recording last steps. A manager can reopen an ended session during
  those 10 minutes if it was ended by mistake.
- Session activity data is then cleared from Supabase tables.
- No cross-session student history is retained — flag counts, approved
  exceptions, and status history reset with each new session.

## Adding students (Quick-add)

The workflow doesn't need a full live roster. Staff see a student in Zoom (or
a TF mentions them in the Slack thread) and only need that one name in
Present.

### Quick-add
- A **Quick-add bar** sits at the top of CamCheck, always visible to
  cam-parsing staff (LTFs and managers).
- Staff type the student's name as it appears in Zoom and press **Enter**.
  Status buttons appear right away so the student is added **and flagged in
  one step**, then claimed by whoever added them.
- **Keyboard-first:** the bar is focusable with a shortcut (e.g. `/`), and
  statuses can be picked with number keys, so staff can flag without reaching
  for the mouse while watching Zoom.
- **Duplicate check:** if the typed name matches a student already in the
  session (case- and spacing-insensitive, and ignoring the nickname part),
  Present opens that student's existing row instead of creating a second one.
  Their flag history, claim, and Exception status carry over. If it's a
  near-match (e.g. "Jon Smith" vs "John Smith"), Present asks "Same person?"
  before adding.
- Staff can **edit a name** after adding it (typos happen fast in class).

### Optional roster paste
- Before class, a manager can paste the class list (one name per line) or
  upload a CSV, if CodePath has one from the course portal.
- Pasted names are used **only for autocomplete** in the quick-add bar. They
  do not appear on the student list until someone flags them.
- Skipping the roster paste is fine; quick-add works with free typing.
- **Privacy:** without a roster paste, Present only stores the names of
  students who were flagged. With one, the full class list sits in the session
  until it's cleared at session end. Prefer skipping it unless autocomplete is
  really needed.

### TF reports through Slack
Regular TFs report students in the existing Slack thread, not in Present. An
LTF or manager sees the name in Slack, quick-adds it in Present, and starts
the workflow. There is no Slack integration; this is a manual handoff. After
the first test run, decide whether an in-app "request a check" button for TFs
would be faster.

### Student name handling
Students appear in Zoom with their full name. Some include a nickname in
parentheses (e.g. "Alejandro (Alex) Rodriguez").

**Name parsing rule:**
- If a nickname is present in parentheses → use the nickname for `[name]` in
  message templates.
- If no nickname → use the first name from the full name.

Store both the name as typed and the parsed first name/nickname.

## Zoom integration (phase 2 — not in MVP)
Deferred until the MVP has been tested in a real class. It would add:
- an automatic live roster (join/leave webhooks, with a REST API fallback)
- "New" badge and New joiners filter
- automatic waiting room state
- alert when a removed student rejoins
- total time in session in the export
- ending the session automatically when the Zoom meeting ends

Requirements when it's picked up: a Zoom Server-to-Server OAuth app
registered by a CodePath admin (a personal Zoom developer account works for
testing), credentials in environment variables only, and a check of Zoom's
current waiting room webhook events, including whether a waiting room move
fires `participant_left`. Participant rows must be marked "left," never
deleted, and returning participants matched to their existing row.

Screenshot-based roster import was considered and rejected: it needs image
text reading (either sending student names to an outside service or
unreliable in-browser reading), captures profile pictures, requires many
screenshots for 200 students, and is never live.

## Roster & student management

### Scale
Classes have 100–200+ students, but the student list only holds students
staff have added, typically a few to a few dozen per session. It must still
stay fast and readable if it grows large.

### Default view
The student list shows everyone added this session (name, current status,
pipeline stage, flag count badge, claiming staff member, Exception badge),
sorted with the most urgent timers at the top. It includes:
- **Search bar** to find a student by name
- **Filter: In workflow** — students currently in the pipeline
- **Filter: In waiting room**
- **Filter: Mine** — students I've claimed
- **Filter: Exception** — students with a verified approved exception
- **Filter: Removed**

### Claiming
When an LTF or manager flags a student, that student is **visibly
claimed** by them. The row shows "You" or the other person's **initials**
(with the full name on hover), which saves space for a two-person team. Other
cam-parsing staff can see the claim but cannot act on the student; managers
can act on any student. This prevents the TFM and LTF from messaging the same
student.

### Flag history (per session)
Each flag event is recorded with a timestamp and status. The row shows a
**flag count badge** ("2nd flag," "3rd flag") so staff can see repeat issues
within the session. History resets at session end.

### Bulk actions (managers)
TFMs often move or admit several students at once in Zoom. Managers can
multi-select students in Present and record **Moved to waiting room** or
**Admitted back** for all of them in one action.

### Concurrent action handling
Every state change must be **idempotent** — if two people record the same
step (e.g. both click "Admitted back"), the second silently succeeds. When a
manager takes over a student, a **"[Name] is handling this"** label appears on
the row for everyone.

## Re-Engagement Workflow (core pipeline)

This mirrors CodePath's official Re-Engagement Workflow. The official doc
opens with an overview (below) and then numbers its steps starting at
"2. Initial Prompt" — there is no separate step 1. The principle behind it: **(1) warm, clear outreach → (2) a rapid, recoverable experiential limit →
(3) a window for the student to show they've adjusted.** If they adjust, they
return to baseline (and the cycle can repeat later if needed). If not, they are
notified, removed, and the team is told in the delivery thread.

The pipeline applies to **any** status. Status records *why*;
pipeline stage records *where the student is in the workflow*.

### Stages
Every step below is done by staff in Zoom. Staff click in Present to record
it, which starts the next timer.

1. **Flag** — cam-parsing staff quick-add the student (or pick an existing
   row) and choose one status. The student is
   claimed by that staff member.
   Notification: *"Prompt 1 ready for [name] — copy and send now."*
2. **Prompt 1** — staff copy the status's Prompt 1 message and send it as a
   private Zoom chat. If the student is **off camera**, the step also shows a
   checklist reminder: *"Use Zoom's 'Ask to Turn On Camera'."* Recording it
   starts the **Prompt 1 wait timer** (default **3 minutes**, configurable).
3. **Prompt 2** — if not resolved when the timer ends, staff send Prompt 2,
   which repeats the initial prompt and **tells the student they'll be moved
   to the waiting room by the :XX mark** (auto-filled from the Prompt 2 wait
   timer). Recording it starts the **Prompt 2 wait timer** (default **3
   minutes**, configurable).
4. **Move to waiting room** — after at least two prompts, if the student is
   still unengaged: staff send the move notice, move them to the Zoom waiting
   room, and record it. This starts the **waiting room timer** (default **3
   minutes**, configurable). Managers can bulk-record moves.
5. **Waiting room message** — immediately after the move, Present prompts the
   staff member to send the waiting room message to everyone in the waiting
   room. This should happen ASAP because being moved without communication
   feels jarring. One message covers all students currently waiting and
   gives the re-admit time (:XX).
6. **Return to main room** — when the waiting room timer ends, staff admit
   the student back (managers can bulk-record admits) and send the return
   message. It asks them to adjust and warns that without a change by the
   :XX mark they'll be removed for the day (auto-filled from the observation
   window). Recording
   the return starts the **observation window** (default **2 minutes**,
   configurable 2–3).
7. **Outcome** —
   - **Adjusted** → staff mark **Resolved**. Timers stop and the student
     returns to baseline. Their history stays on the row. If they slip again
     later in the session, they are flagged again and **start over at
     Prompt 1**. The flag count badge shows it's a repeat.
   - **Continued non-engagement** (camera still off, AFK, or talking but not
     meeting the standard) → staff send the removal message, remove the
     student from Zoom, and record **Removed**. The student may not re-enter
     that session. Their time in session up to that point determines present
     vs. absent.
8. **Delivery thread log** — on removal, Present shows a one-click copyable
   report for the session's Slack delivery thread. It includes the student and
   reason, first- and second-check-in timestamps, waiting-room move time,
   return/final-reminder time, and removal time. It also reminds staff to take
   and paste a screenshot of the student's camera situation directly into
   Slack for IPM/Ops follow-up. Present does not store screenshots.

Staff can mark a student **Resolved** at any stage before removal. This stops
all timers.

### Correcting an accidentally recorded step
Every numbered item in the progress tracker is interactive for staff with
edit access. Selecting a different step MUST show a confirmation before the
student's tracked stage changes. This is a correction control for missed or
accidental clicks; it does not perform any action in Zoom.

- Previous events remain in the audit history.
- The correction records a dedicated `stage_corrected` event with the prior
  and corrected stages; it MUST NOT create a false Prompt 1 or Prompt 2 sent
  event.
- Correcting to a timed step starts that step's full timer from the correction
  time. Correcting to Flagged stops the current timer.
- Moving-vehicle cases cannot be corrected into Waiting room or Return.
- Selecting Outcome asks staff to choose Resolved, Exception, or Removed.
- Read-only users can see the tracker but cannot change it.

### Moving vehicle path
Students flagged **Moving vehicle** follow a shorter path with **no waiting
room**:
1. **Prompt 1** — the vehicle initial prompt (asks them to exit Zoom and
   rejoin once they meet the standards).
2. **Prompt 2** — the second prompt with the vehicle ending: *"If I don't see
   a change by the :XX mark, I'll need to remove you from the session for the
   day!"*
3. **Removal** — if nothing changes by the Prompt 2 deadline, staff send the
   removal message, remove them, and record **Removed**.

Staff may also skip ahead and remove right away for safety. Encouraging a
driver to keep replying to staff can push them to use their device while
driving. Rows with this status show a **"Remove now (safety)"** action at
every stage. Every removal records a time and produces the delivery thread log
line.

Do not confuse this with a *stationary* vehicle, which can be a verified
exception (below).

### Exceptions
Some students have approved exceptions to the engagement standards:
- **ADA accommodation**
- **Two devices** — the computer's webcam/mic doesn't work, so a second device
  serves as camera/mic
- **Stationary vehicle** — the student may be asked to show their background
  to confirm

**Resolved** means the student corrected the flagged issue during the
session. **Exception** means staff verified that no correction or further
workflow action is required because an approved accommodation or another
permitted situation applies.

Staff can send a normal re-focus prompt, and once they've verified the
student falls under an approved exception, they mark the student
**Exception** with the exception type. This:
- exits the workflow (stops all timers)
- shows an **Exception** badge on the row for the rest of the session, so other
  staff don't restart the workflow
- shows a warning if anyone tries to flag an Exception student again (they can
  still override if something new comes up)

When marking a student Exception, staff can add an optional **free-text note**
(e.g. "Confirmed two-device setup, phone is camera").

**Privacy:** ADA accommodations are sensitive. The row badge shows only
"Exception." The exception type is visible only on the student's detail view
to cam-parsing staff and managers. The export includes **Exception (Y/N)** and
the **note**, not the exception type. The note field shows helper text
reminding staff not to enter medical or disability details.

### Keep in mind (from CodePath's workflow)
Staff are not equipped for back-and-forth with students at scale. Present
supports short, templated messages, not in-app chat. If a conversation drifts,
staff keep replies warm and responsive while still holding the limit (the
waiting room move or removal continues).

### Timer grace window
If a timer ends while a staff member is mid-action on that student (e.g.
copying a message), a **10-second countdown prompt** gives them time to finish
before the next step's alert fires.

### Timer state persistence
All timer start times are stored as absolute UTC timestamps in Supabase.
Never store a countdown value; always derive remaining time from
`now - timer_started_at`.

## Student status field
Choose one status for each flag. The selected status starts the workflow and
determines the message template and workflow path. Status names match
CodePath's official
messaging:
- **Off camera** (Prompt 1 step adds the "Ask to Turn On Camera" reminder)
- **Out of frame** (on camera but not fully visible: blocked, too dark,
  camera pointed away)
- **Calling in from a phone**
- **Moving vehicle** (uses the vehicle path: no waiting room, removal warning
  instead)
- **Distracted** (on camera but not engaged) — CodePath has no separate
  template, so it **uses the Out of frame message**.

Each new flag records one status and uses that status's template. Moving
vehicle uses the vehicle path.

## Message templates
These are CodePath's official messages. Copy them exactly, including emoji
(😄, 🧡) and line breaks. The clipboard copy must preserve emoji and bullet
formatting for Zoom chat.

### Rules
- All messages are private Zoom chats to the student, except the waiting room
  message, which goes to everyone in the waiting room.
- `[Name]` uses the name parsing rule (nickname if present, otherwise first
  name). Initial prompts open with "Hi there!" / "Hello!" and don't use a name.
- **`:XX` auto-fill:** several messages give a deadline as a minute of the
  hour (e.g. "by the :42 mark"). Present fills `:XX` automatically from the
  relevant timer (current time + timer length, rounded up to the next minute),
  shown highlighted so staff can check or edit it before copying.
- Staff can edit any message in the copy box before copying. Edits apply to
  that one copy only; the stored template doesn't change.
- The "NOTE" lines under each initial prompt in CodePath's doc are guidance
  for staff, **not** part of the message. Present shows them as a small hint
  under the copy box and never copies them.

### Which message goes with which stage
| Stage | Message | `:XX` fills from |
|---|---|---|
| Prompt 1 | Initial prompt for the status | — |
| Prompt 2 | Second prompt (standard or vehicle ending) | Prompt 2 wait timer end |
| Move to waiting room | Move to waiting room | — |
| Waiting room message | Waiting room communication (group) | Re-admit time |
| Return to main room | Return to main Zoom room | Observation window end |
| Removal | Continued non-engagement | — |
| Any stage, when a student replies | Common responses (quick replies) | — |

### 1. Initial prompts (Prompt 1)

**Off camera**
> Hi there! I noticed your camera is off and just wanted to check in with you!
> 😄 Having cameras on is an important soft skill we strive to build in this
> class, and is a requirement. Would you be able to turn your camera on, in
> order to stay with us?

**Out of frame**
> Hi there! We noticed you're not fully visible on camera right now - just
> wanted to check in with you! 😄 Being present and engaged is something we're
> working on together as a class skill, and it really helps create that
> collaborative learning environment we're going for. Would you mind making
> sure you're fully visible and staying present with us?

**Calling in from a phone**
> Hi there! We noticed you're calling in from a phone and wanted to check in!
> 😄 In order to be on the same page as your peers & fully participate in
> session today, you'll need to call in from a computer. Would you be able to
> call in again on your computer, in order to stay with us?

**Moving vehicle**
> Hello!
>
> It looks like you are on the move in a vehicle currently.
>
> We ask that you please exit the Zoom currently and then rejoin once you are
> able to fulfill Codepath's standards of engagement for being in this space:
>
> - Cameras on + visible in frame
> - Calling in from a computer
> - Calling in from a singular, stable location
>
> Thank you!

**Distracted** — uses the Out of frame message above.

Staff hint shown under every initial prompt (not copied): *"Engineers who
aren't able to comply at this time are moved to the waiting room for [N] min.
Thereafter they may be invited to exit and join a future session."* `[N]` is
the session's waiting room timer (default 3). CodePath's doc says 5 minutes
here, but the decided default is **3 minutes**.

### 2. Second prompt (Prompt 2)
Present builds this from three parts: the opening line, the student's initial
prompt repeated word for word, and the ending for their path.

> Hi [Name]! Popping this message here once more:
>
> [Initial prompt for the chosen status, repeated]
>
> If I don't hear from you or see a change by the :XX mark, I'll be moving you
> to the waiting room for a few minutes to get your attention!

**Moving vehicle ending** (replaces the last paragraph):
> If I don't see a change by the :XX mark, I'll need to remove you from the
> session for the day!

### 3. Move to waiting room
> Hi [Name]! Since I haven't gotten a response from you yet, I'm moving you to
> the waiting room now. This'll hopefully grab your attention and give you a
> few minutes to get ready to fulfill the standards of engagement for this
> space!

### 4. Waiting room communication (group message)
> Hi waiting room! If you are placed here, you have been momentarily removed
> from session because you may not have fulfilled one or more of Codepath's
> standards of engagement in this space:
>
> - Cameras on + visible in frame
> - Calling in from a computer
> - Calling in from a singular, stable location
>
> You were placed in this room after Codepathers attempted to reach out to you
> at least 2 times.
>
> Don't worry! You'll get re-admitted, and get the chance to fulfill these
> standards of engagement before you get fully removed from the day. The time
> of re-admit is the :XX mark. Please use this time to get fully settled in &
> ready to participate when you're back in our space!

Because one message covers everyone in the waiting room, `:XX` fills with the
**latest** re-admit time among students currently waiting, so nobody is told
a time earlier than when they'll actually return. Staff can edit it.

### 5. Return to main Zoom room
> Hi there and welcome back! I'm re-boosting my ask above - would you be able
> to take a look and see if you can adjust in order to stay with us today?
>
> If I don't receive a response or see a change by the :XX mark, I'll need to
> remove you from session for the day, which will prevent you from rejoining
> and will likely cause you to incur an absence.
>
> We want you here - so let's get green on the standards of engagement
> together! 🧡

### 6. Continued non-engagement (removal)
> Hi [Name], since I haven't been able to get in contact with you, I'll be
> going ahead and removing you from the session now. I hope to see you again
> next session! 🧡

Also used for Moving vehicle removals.

### Common responses (quick replies)
Official replies for things students commonly say back. Available from any
student row in the workflow as a **"Quick replies"** menu, each with a
one-click copy. Sending a quick reply does **not** pause or reset timers.
Staff keep holding the limit and decide whether to mark Resolved.

**Student says: "I just went to the bathroom / went to open the door / went
to grab water / my charger, etc."**
> Thank you for the response! As a reminder, if you need to step away for any
> reason, please exit the Codepath space entirely - you're able to rejoin when
> you are back at your keyboard, present + engaged once more!
>
> You'll still be marked present as long as you're in session for at least 90
> minutes, so you're able to do these 'step aways' as needed as long as it
> doesn't exceed 30 minutes.

**Student says: "Sorry, my camera isn't working today"**
> Thank you for letting me know! Since we do ask that students be cams on
> while they're in our space, I'd like to work together with you to see if we
> can figure out a way to keep you here today. Do you think you could join the
> meeting with your laptop + phone, and have your phone serve as your webcam
> for today?

If the student then joins with their phone as the camera, staff mark them
**Exception → Two devices**.

**Student says: "That won't work for me today, can I get an exemption? I
really want to be here."**
> I completely understand, and I really appreciate you making the effort to be
> here! We hold the same engagement standards across our learning spaces so
> everyone has the opportunity to be on the same page for participation,
> collaboration, and connection with their learning community.
>
> We'd love to have you stay if you're able to meet the engagement standards.
> If not, you can utilize one of your absences for today, or you can take some
> time to step away to set up your environment and re-join us after! You'll
> still be marked present as long as you're in session for at least 90
> minutes, so your 'step away' wouldn't cause you to be marked absent.

The quick replies list should be easy to extend. More replies will be added
later.

### Exception messages
CodePath has no separate template for approved exceptions. Marking a student
Exception records it (with an optional note); no message is required.

## Notification system

### Setup
All users see an **"Enable sound alerts"** button on page load. This is the
user gesture browsers require before playing audio. If it hasn't been
clicked, show a visible "sound is off" warning.

### Cam-parsing staff notifications (claimed students only)
LTFs and managers only get alerts for students they've claimed.
Each is an in-app toast + sound ping.

| Trigger | Notification |
|---|---|
| Student flagged | *"Prompt 1 ready for [name] — copy and send now"* (+ "Ask to Turn On Camera" if off camera) |
| 10s before Prompt 2 is due | *"Prompt 2 due in 10s for [name]"* |
| 10s before waiting room move is due | *"Move [name] to waiting room in 10s"* |
| Student recorded as moved | *"Send the waiting room message now"* |
| 10s before waiting room time ends | *"Admit [name] back in 10s"* |
| Student recorded as admitted | *"Send the return message to [name]"* |
| 10s before observation window ends | *"Decide on [name] in 10s: resolved or remove"* |

### Manager notifications (all students)
- **Admit-back due** for any student in the waiting room, grouped so a TFM can
  bulk-admit (*"3 students ready to admit back"*)
- **Removal recorded** by any staff member
- Delivered as in-app toast + **tab title badge** (e.g.
  `(2) Present — Action Needed`) + sound ping

Staff are expected to keep Present open in a background tab while
multitasking. The tab badge shows from other tabs; the sound catches attention
without watching the screen.

## Waiting room queue, removal log, and oversight
In the chosen design (see Design intent) these sit on the main CamCheck page
under the student table, visible to **both LTFs and managers** (the LTF moves
students to the waiting room too):
- **Waiting room queue** — every student currently in the waiting room with a
  countdown to admit-back, "Copy waiting room message," and "Mark admitted"
- **Removal log** — everyone removed this session, with a copyable
  delivery-thread report containing the reason and workflow timestamps, plus a
  reminder to attach the camera screenshot in Slack ("Copy for Slack thread,"
  plus "Copy all")
- **In workflow** — the student table's "In workflow" filter

**Manager-only:** multi-select bulk "Moved to waiting room" / "Admitted
back," starting/ending/reopening sessions, timer defaults, Session Exports,
and the Staff page. Managers can act on any student, take over a claim
("[Name] is handling this"), and record any step. Updates arrive in real time via Supabase. If the
realtime connection drops, show a visible stale-data warning.

## Excel export

### Generation
Triggered automatically **10 minutes after** the session ends (manual End
session or auto-end), server-side, whether or not anyone is connected. The file is stored in
**Supabase Storage**.

**Columns (one row per student who was flagged, marked Exception, or removed):**

The workbook MUST begin with these staff-facing columns, using the exact
labels and order confirmed for the pilot spreadsheet:

1. Session Date
2. Student Name
3. Reason
4. TF
5. 1st Check-in
6. 1st Check-in Timestamp
7. 2nd Check-in
8. 2nd Check-in Timestamp
9. Handoff Status
10. TF Notes

For the pilot, `TF` is the optional **Your name** setting (blank when the
setting is blank), each check-in value records whether its corresponding
prompt was sent, the paired timestamp comes from that prompt event,
`Handoff Status` records the student's end-of-session outcome, and `TF Notes`
uses the optional staff note when one was recorded. Timestamp columns use
**Eastern Time (ET)**. Additional audit columns may follow these ten columns.

- Student full name
- Status(es) flagged during session
- Flag count
- Prompt 1 / Prompt 2 sent timestamps
- Moved to waiting room timestamp(s)
- Admitted back timestamp(s)
- Outcome: Resolved / Removed / Exception / Still in workflow at session end
- Removal timestamp (if removed) and whether it was a moving-vehicle early exit
- Exception (Y/N)
- Exception note (optional free text from staff)
- Staff member who claimed / resolved / removed
- (Phase 2) Total time in main session from Zoom join/leave data. In the
  MVP, present/absent decisions use Zoom's own attendance report plus the
  removal timestamp above.
- All timestamps in **Eastern Time (ET)**

### Session export menu
A **Session Exports** section (managers only) lists all past exports by Zoom
Meeting ID + date. Any manager can download any past `.xlsx` at any time.
Exports persist until manually deleted or a retention policy is applied.

After export, session activity data (roster, flags, timers) is cleared from
Supabase tables. The `.xlsx` in Storage is the permanent record.

## Breakout page (future phase — not in MVP)
**Do not build this in the MVP.** Kept here so the decisions are ready when
the page is picked up. When built: route `/breakout`, accessible to **all
roles**, template-only (no roster, no timers, no automation). Managers paste
the breakout room assignment link and the session's Slack thread link; all
other content is static.

### Breakout room assignments
TF manager pastes a link to the student-facing breakout room assignments
(e.g. a Google Sheet or Zoom breakout list). Displayed prominently so all TFs
can see who is in what room before visiting.

### Slack help-request reminder
Configurable per session (stored in Supabase, not localStorage). TF manager
pastes the current session's Slack thread link before class. A new Slack
thread is created every session in CodePath's tech-help channel.

One-click copy button. TF fills in the room number before pasting into Zoom
chat:
> "Hey team! Looking good — I'm going to check in on another room for a bit.
> If you get stuck while I'm away, click here: [Slack link] and just type in
> Room [#] to request a tech fellow. We'll jump back in as soon as we can!"

### UMPIRE framework
Plain reference card — bold step letters and indented sub-points. Single
"Copy" button copies the whole framework. No interactive checkboxes.

- **U — Understand the problem**: Inputs / Outputs / Constraints / Edge Cases
- **M — Match**: have you seen a problem like this before?
- **P — Plan** your approach (written plan or pseudo code)
- **I — Implement**
- **R — Review** (test run the code)
- **E — Evaluate** (time and space complexity)

### UPI method
Same plain reference card treatment. Separate card with its own "Copy" button.

- **U — Understand the problem**: Inputs / Outputs / Constraints / Edge Cases
- **P — Plan** your approach (written plan or pseudo code)
- **I — Implement**

UMPIRE and UPI are two distinct cards — never merge them into one copyable block.

## Design intent
**Chosen design: "Combined" (concept 3 Next-Action Queue + Ops Console
table, waiting room queue, and removal log).** Exact colors, fonts, layout,
and component details: `docs/design/DESIGN.md`.

- **Light theme is primary** (the chosen design). A dark theme is
  user-toggleable, stored in `localStorage` (per-user, per-device), built with
  Tailwind's dark mode. Dark keeps the same color *meaning*, not an inverted
  palette.
- Status colors carry meaning: red = due now / removal decision (pulsing),
  amber = prompted/waiting, purple = in waiting room, green = resolved,
  blue = Exception, gray = removed. Teal is the action color (buttons, focus).
- **IBM Plex Sans** for UI text, **IBM Plex Mono** for timers, `:XX` marks,
  and meeting IDs.
- This is a live tool used while watching Zoom. Glanceability and clarity of
  state matter above everything else.

## Timezones & locale
- All timestamps stored in **UTC**.
- Displayed in the **user's local browser timezone** (PST/CST/EST).
- Excel export and delivery-thread log lines use **Eastern Time (ET)**.
- US timezones only.

## Non-goals (decided — do not relitigate without checking with user)
- **No automated camera-off detection.** A human flags it; automation only
  handles timing and records.
- **No Zoom actions from the app.** Present never sends chats, moves to the
  waiting room, admits, asks to turn on camera, or removes anyone. Staff do
  all of that in Zoom and record it in Present.
- **No in-app chat with students.** Templated messages only.
- **No cross-session analytics.** Session data is cleared after each class.
- **No Slack integration.** Slack links and delivery-thread log lines are
  copy/paste only. No webhook, bot, or API connection.
- **No screenshot storage.** Screenshots go directly to the Slack delivery
  thread.
- **No Breakout page in the MVP.** Deferred to a future phase (spec kept in
  Breakout page (future phase)).
- **No per-student breakout room tracking in the app.**
- **No Zoom API in the MVP.** Deferred to phase 2 (see Zoom integration).
- **No screenshot-based roster import.** Considered and rejected (see Zoom
  integration).

## Known bugs & architecture notes
- **Interval-driven full re-renders destroy focused input fields.** A prior
  prototype rebuilt the whole roster via `innerHTML` every second, wiping
  inputs mid-keystroke. Prefer targeted state updates; never fully re-render
  while a user could be typing.
- **`window.storage` does not exist outside Claude.ai's artifact sandbox.**
  The prototype used it. Do not reference or port it.

## Data & compliance
- **Pilot:** student names typed into Present stay in the browser on the
  owner's laptop and are cleared 10 minutes after the session ends. No student
  data is sent to any server or third-party service. The downloaded `.xlsx`
  contains real names; the owner stores or deletes it like any other class
  record. Code, seed data, and tests still use **fake names only**.
- In the multi-user phase, only the names of students staff add (plus an
  optional pasted roster) are stored, and all of it is cleared at session end.
- Student full names and session activity are stored in Supabase and
  processed on Vercel. Whether these vendors need sign-off under CodePath's
  data agreements has not been verified.
- **Prototype/testing phase: fake student names only.** No real student data
  in Supabase or Vercel until CodePath confirms compliance.
- ADA accommodation status is sensitive. Store and display the minimum needed
  (see Exceptions).
- Before any live class, raise the Supabase + Vercel vendor question with
  CodePath management or their compliance contact.

## Open questions (confirm before building affected features)
- **Class roster source:** does CodePath have an exportable class list (from
  the course portal) that managers could paste for autocomplete? Not required
  for the MVP.
- **Google Workspace OAuth:** attempt a sign-in with a real @codepath.org
  account. If blocked, switch to magic link (config change only).
