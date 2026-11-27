# Present

Present is a workflow tool for CodePath staff running live Zoom classes. It
helps staff follow up with students who may not be meeting engagement
expectations, keep track of time-sensitive steps, and create a clear record of
what happened.

Present supports staff. It never sends messages or takes actions in Zoom.

## Product walkthrough

[![Watch the Present product walkthrough](docs/images/present-demo-thumbnail.png)](https://youtu.be/8YNhySkFIB0)

*Watch a short walkthrough of Present's practice workflow, from flagging a
student to exporting the session report.*

> **Practice-mode note:** This walkthrough uses 20-second timers, so alerts
> appear frequently. In a live class, staff use configurable check-in timers
> in the 3-5 minute range (standard check-ins default to 3 minutes), so alerts occur
> less often.

## The problem

During a live class, staff may need to check in with students who are off
camera, out of frame, distracted, calling from a phone, or in another
situation that needs attention.

Keeping track of several students, messages, timers, Zoom actions, and notes
at once can be difficult. Important follow-ups can be missed, and it can be
hard to maintain a consistent process across a class session.

## The solution

Present gives staff one place to manage the re-engagement process beside Zoom.

Staff can:

- Add a student and record why they were flagged.
- Follow a clear series of check-ins.
- Copy and edit ready-to-send Zoom messages.
- Track time remaining for each student.
- Receive visual and optional sound alerts when action is needed.
- Record whether the student was Resolved, marked as an Exception, or Removed.
- Download an Excel report when the session ends.

## How the workflow works

1. **Flag a student.** Staff add a student and select the reason for the
   check-in.
2. **Send check-ins.** Present shows the next message to send in Zoom and
   tracks the time until the next step.
3. **Follow up.** If needed, staff can move the student to the waiting room,
   admit them back, and monitor the return period.
4. **Record the outcome.** Staff mark the student as Resolved, Exception, or
   Removed. If someone clicks the wrong step by mistake, they can correct the
   workflow without losing the history.
5. **Download the report.** When the session ends, Present downloads an Excel
   file with the student's check-ins, timestamps, outcome, and staff notes.

## Key product decisions

### Staff stay in control

Present does not connect to Zoom or take actions for staff. Staff send
messages, move students, and make decisions themselves. Present helps them
stay organized and documents what happened.

### Built for a real pilot

The first version runs locally on one laptop and keeps session information in
the browser. This keeps the pilot simple and lets the workflow be tested before
adding accounts, shared access, or online storage.

### Respecting privacy

Present clearly separates **Resolved** from **Exception**:

- **Resolved** means the student corrected the issue.
- **Exception** means the student has an approved or permitted situation and
  does not need more follow-up.

The exported report does not include the type of exception. It records the
final outcome and an optional staff note only.

### Designed for live classes

Present is meant to stay open beside Zoom. It highlights urgent work, shows
overdue students clearly, and includes Practice mode so staff can rehearse with
fake names before a real session.

## Features

- Student check-in workflow with editable steps
- Five flag reasons
- Timers and overdue reminders
- Optional sound alerts
- Ready-to-copy Zoom messages and quick replies
- Waiting-room tracking
- Resolved, Exception, and Removed outcomes
- Excel session report
- Practice mode with shortened timers
- Dark mode and keyboard-friendly controls

## Technical implementation

Present is built with:

- **Next.js, React, and TypeScript** for the web application.
- **Tailwind CSS** for the interface, including light and dark themes.
- **Browser storage** to save an active session locally during the pilot.
- **A background timer** to keep workflow deadlines accurate while staff work
  in Zoom.
- **ExcelJS** to create downloadable Excel session reports.
- **Vitest and Playwright** to test both individual features and the complete
  practice workflow.

The app is structured so local browser storage can later be replaced with a
secure shared system without rebuilding the interface.

## Quality checks

The MVP includes:

- Automated checks for the workflow, timers, alerts, and Excel report.
- A full practice test that starts a session, takes a fake student through the
  workflow, ends the session, and checks the downloaded Excel file.
- Keyboard navigation, visible focus states, and reduced-motion support.

## What I would build next

- Multi-user collaboration for TFMs, LTFs, and other staff.
- Secure sign-in and role-based access.
- Live updates when multiple staff are working in the same session.
- A secure shared data system for sessions and reports.
- Usability testing during live class sessions and improvements based on staff
  feedback.

## Run locally

Install and build once while connected to the internet:

```powershell
npm install
npm run build
```

For each class session:

```powershell
npm start
```

Open [http://localhost:3000](http://localhost:3000) in its own browser window
beside Zoom. Avoid leaving Present in a hidden tab because browsers may delay
timers in background tabs. Stop the local server with `Ctrl+C` after class.

## Rehearse before class

Use fake student names for this rehearsal:

1. Start a session and open **Settings**.
2. Enter your name for the export, enable **Practice mode**, and save.
3. Add a fake student and take them through Prompt 1, Prompt 2, waiting room,
   admit, and Resolved.
4. Confirm the sound toggle works and that due alerts are noticeable.
5. End the session and open the downloaded `.xlsx`. Confirm the student row,
   check-in timestamps, handoff status, and TF name are correct.
6. Reopen the session once and confirm its auto-end deadline is extended by one
   hour, then end it again for a fresh export.

The automated version of the same core rehearsal is available with:

```powershell
npm run test:e2e
```

## Development

```powershell
npm run dev
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

Product behavior is defined in [`docs/SPEC.md`](docs/SPEC.md), and milestones
are tracked in [`docs/PLAN.md`](docs/PLAN.md) and
[`docs/PROGRESS.md`](docs/PROGRESS.md).
