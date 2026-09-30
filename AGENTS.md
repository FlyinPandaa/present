# AGENTS.md — Present

Present is a web app that runs CodePath's Re-Engagement Workflow for students
who aren't meeting engagement standards during live Zoom classes: it tracks
timers, gives staff the exact message to copy at each step, and records what
happened. Staff do everything in Zoom themselves; Present never acts in Zoom.

## Current phase: local pilot
Build **Phase 0** only: a single-user app that runs on the owner's laptop
(`localhost`), with **no sign-in, no database server, and no deployment**.
Data lives in the browser's `localStorage`. The owner will use it in one or
two real class sessions. Multi-user features (Supabase, auth, roles,
realtime, Vercel) are Phase 1 and must not be built now.

## Read these first, in order
1. `docs/SPEC.md` — the product spec. Start with **"Current phase: local
   pilot"**, which overrides the rest. Source of truth for behavior, message
   templates (copy them verbatim), and non-goals.
2. `docs/PLAN.md` — Phase 0 milestones P0–P7 with "done when" checks, data
   shape, workflow rules, and when to stop and ask.
3. `docs/design/DESIGN.md` — colors, fonts, layout, components.
   `docs/design/camcheck-reference.html` is the mockup markup (reference
   only; do not ship or import it).
4. `docs/PROGRESS.md` — create it at P0; update it at the end of each
   milestone.

## Status
Spec and design are final for the pilot. **No code exists yet. Start at P0.**

## Rules
- Follow the milestones in order. Finish each one's checks before moving on.
- If SPEC and PLAN disagree, SPEC wins. If SPEC is silent, pick the simplest
  option and record it in `docs/PROGRESS.md`.
- **Fake student names only** in code, tests, fixtures, seed data, and docs.
- No backend, cloud services, accounts, analytics, or network calls with
  student data. The app must work fully offline once built.
- Keep persistence behind the `SessionStore` interface so Phase 1 can swap in
  Supabase.
- Don't commit or push unless the owner asks.
- Don't build anything listed under Non-goals in SPEC or "Phase 0 out of
  scope" in PLAN.
- Keep message template text byte-for-byte identical to SPEC, including emoji.
- Avoid full re-renders on timer ticks; never let a live update steal focus
  from an input (see Known bugs in SPEC).

## Commands (once P0 exists)
- `npm run dev` — development
- `npm run build && npm start` — how the owner runs it for class
- `npm run lint` · `npm run typecheck` · `npm test`
