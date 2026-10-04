# Present

Present is a local workflow assistant for CodePath staff running the
Re-Engagement Workflow during live Zoom classes. It tracks the next action,
provides the approved message to copy, and records what happened. Present
never sends messages or performs actions in Zoom.

## Current phase

Phase 0 is a single-user pilot that runs only on the owner's laptop. There is
no sign-in, backend, cloud service, or deployment. Session data stays in the
browser's `localStorage` and the app is designed to work offline after it has
been built.

## Run it for class

Install and build once while connected to the internet:

```powershell
npm install
npm run build
```

For each class session:

```powershell
npm start
```

Then open [http://localhost:3000](http://localhost:3000) in its own browser
window beside Zoom. Avoid leaving Present in a hidden tab because browsers may
delay timers in background tabs.

Stop the local server with `Ctrl+C` after class.

## Rehearse before class

Use fake student names for this rehearsal:

- Start a session and open **Settings**.
- Enter your name for the export, enable **Practice mode**, and save.
- Add a fake student and take them through Prompt 1, Prompt 2, waiting room,
  admit, and Resolved.
- Confirm the sound toggle works and that due alerts are noticeable.
- End the session and open the downloaded `.xlsx`. Confirm the student row,
  check-in timestamps, handoff status, and TF name are correct.
- Reopen the session once and confirm its auto-end deadline is extended by one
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
