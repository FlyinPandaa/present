# Hosted pilot access gate and simplified session start

**Status:** Approved

**Author:** Michael / Codex

**Date:** 2026-11-11

**Reviewers:** Michael
**Target milestone:** Hosted Tech Fellow pilot, before visual redesign

## Context

Present currently runs as a single-user localhost pilot. A Tech Fellow test
needs a shareable hosted URL without exposing the workflow to anyone who finds
that URL. At the same time, the Zoom Meeting ID and optional roster controls
add setup work that is not needed for the next test.

This milestone adds a lightweight shared access gate to a Vercel deployment.
It does not turn Present into a multi-user system: every browser keeps its own
session data in local storage, and users do not collaborate in the same
session. The shared code is a temporary pilot control, not a replacement for
CodePath sign-in, roles, or audit history.

The visual redesign follows this milestone as separate work. This scope adds
only the minimum access and start-flow UI needed for testing.

## Functional Requirements

### Simplified session start

- FR-1: The start screen MUST NOT show a Zoom Meeting ID input.
- FR-2: The start screen MUST NOT show roster upload or paste controls.
- FR-3: The start screen MUST show the local calendar date and one primary
  `Start today’s CamCheck` action.
- FR-4: Starting a session MUST create or resume the single CamCheck
  session for that browser and local date, using the internal session key
  `camcheck_<YYYY-MM-DD>`.
- FR-5: New sessions MUST store the internal meeting identifier `camcheck`
  only for backward compatibility with the existing local session model and
  export code. The identifier MUST NOT be shown as a Zoom meeting ID.
- FR-6: Existing stored sessions created with a Zoom Meeting ID MUST remain
  readable through the existing current-session pointer. No destructive storage
  migration is permitted.
- FR-7: The exported workbook filename MUST use
  `present_camcheck_<YYYY-MM-DD>.xlsx` for sessions created by the simplified
  start flow.

### Rotating access code

- FR-8: Production and preview deployments MUST require a shared access
  code before a visitor can open `/` or `/camcheck`.
- FR-9: The current access code MUST be derived server-side from a private
  environment secret and the current UTC six-hour window. The secret and
  derivation inputs MUST NOT be sent to the browser.
- FR-10: The code MUST be a 12-character uppercase base32 value derived
  from an HMAC; it MUST NOT be a short numeric PIN.
- FR-10a: For 15 minutes after each rotation, the immediately previous code
  MUST also be accepted. Older codes and the previous code after that interval
  MUST be rejected.
- FR-11: A successful code submission MUST create a signed, `HttpOnly`,
  `Secure` (in production), `SameSite=Lax` browser cookie valid for eight
  hours. Existing verified users MUST remain able to finish a class session
  through a six-hour code rotation.
- FR-12: Invalid, expired, blank, malformed, or missing code submissions
  MUST return the same generic error. The response MUST NOT reveal the current
  code, rotation window, or whether a supplied value was close.
- FR-13: Unverified visitors MUST be redirected to `/access`. A valid
  `next` destination MUST return them only to an internal Present route.
- FR-14: Present MUST NOT provide a browser-visible endpoint that reveals
  or generates the current access code.
- FR-15: The code MUST be distributed by the pilot owner outside Present.
  A local CLI helper MAY print the current code when run with the private
  secret in its environment.

### Deployment and operations

- FR-16: The repository MUST include an `.env.example` listing required
  secret names with placeholder values only.
- FR-17: Vercel deployment instructions MUST require
  `PRESENT_ACCESS_CODE_SECRET` and `PRESENT_ACCESS_SESSION_SECRET` in Vercel
  environment settings. Neither secret may be prefixed `NEXT_PUBLIC_`.
- FR-18: If either required secret is absent in production, the access
  gate MUST deny access safely and return a generic configuration error.
- FR-19: Local development MAY use `.env.local` with both secrets. The app
  MUST NOT silently disable the gate when a secret is absent.

## Non-Functional Requirements

- **NFR-1 (security):** Access-code generation and cookie signing MUST use
  HMAC-SHA-256 and timing-safe signature comparison where the runtime allows.
- **NFR-2 (security):** The access endpoint MUST set `Cache-Control: no-store`.
- **NFR-3 (security):** The gate MUST use HTTPS-only cookie behavior in
  production. Cookies MUST have `Path=/` and no JavaScript access.
- **NFR-4 (reliability):** Middleware validation and access submission SHOULD
  complete without database or third-party service calls.
- **NFR-5 (accessibility):** The access page MUST have a labeled code input,
  keyboard submission, visible focus state, and an announced generic error.
- **NFR-6 (performance):** The access page and middleware MUST add no client
  bundle containing secrets or HMAC source values beyond public route logic.

## Acceptance Criteria

### AC-1: Simplified access entry (FR-1, FR-2, FR-3)

Given an unverified visitor opens `/access`,
  when the page renders, then no Meeting ID or roster control is present and
  the access-code field is labeled.
### AC-2: Start a simplified session (FR-4, FR-5)

Given a verified visitor opens `/`, when they select
  `Start today’s CamCheck`, then they reach `/camcheck` with a session whose
  ID is `camcheck_<local-date>` and whose internal meeting identifier is
  `camcheck`.
### AC-3: Resume today’s session (FR-4)

Given a verified visitor already has an active CamCheck
  session for today, when they return to the start page, then the primary
  action resumes that same session without overwriting students or events.
### AC-4: Preserve an existing session (FR-6)

Given local storage contains a pre-change session and the
  current-session pointer references it, when `/camcheck` loads, then the
  existing session remains available.
### AC-5: Name the download (FR-7)

Given a new simplified-flow session is ended, when its
  workbook downloads, then its filename is
  `present_camcheck_<YYYY-MM-DD>.xlsx`.
### AC-6: Redirect unverified visitors (FR-8, FR-13)

Given a visitor lacks a valid access cookie, when
  they request `/` or `/camcheck`, then they are redirected to `/access`.
### AC-7: Verify a current access code (FR-9, FR-10, FR-11)

Given a valid code for the current UTC
  six-hour window, when it is submitted, then the server sets a signed
  HttpOnly session cookie and redirects to the requested internal route.
### AC-8: Continue through code rotation (FR-11)

Given a visitor authenticated immediately before a code
  rotation, when the rotation occurs before their eight-hour cookie expires,
  then they can continue using Present.
### AC-9: Deny an invalid access code (FR-12)

Given a blank, invalid, expired, or malformed code, when
  it is submitted, then access is denied with the same generic visible error
  and no secret-related response text.
### AC-10: Prevent open redirects (FR-13)

Given an access URL contains an external `next` value,
  when valid access is granted, then the visitor is redirected to `/`, not the
  external URL.
### AC-11: Keep secrets private (FR-14, FR-15, FR-16, FR-17)

Given the built browser bundle and public routes are inspected, when no
owner-operated CLI is invoked, then neither secret nor a current-code endpoint is
  available; `.env.example` contains placeholders only.
### AC-12: Deny unsafe configuration (FR-18, FR-19)

Given a required secret is missing, when an access
  request is made, then the app denies entry with a generic configuration
  error rather than permitting access.

## Edge Cases

- EC-1: At a six-hour boundary, both the new code and immediately previous
  code are valid; the previous code expires exactly 15 minutes later.
- EC-2: A browser with an expired or tampered cookie is redirected to
  `/access` and cannot use a stale session.
- EC-3: An access request with JSON missing `code`, a non-string code, or
  an oversized code receives the same generic denial as an incorrect code.
- EC-4: An existing user who refreshes during their eight-hour authenticated
  session retains access even if the shared code has rotated.
- EC-5: An older Meeting-ID-based local session remains readable only when
  it is already the current browser session; the simplified start screen does
  not search for or expose old meeting IDs.
- EC-6: Multiple separate class sessions on the same browser and calendar
  day are out of scope. The pilot supports one CamCheck session per local day.
- EC-7: If a tester clears cookies, they must enter the current access code
  again; clearing local storage separately affects only their local session.

## API Contracts

```ts
interface AccessRequest { code: string; next?: string }

interface AccessSuccess {
  ok: true;
  redirectTo: "/" | "/camcheck";
};

interface AccessFailure {
  ok: false;
  error: "Access code could not be verified." | "Access is unavailable.";
};

// POST /api/access
// 204/303 with Set-Cookie on success; 400/503 with no Set-Cookie on failure.
```

No API route may return the active code, HMAC digest, rotation timestamp, or
environment configuration values.

## Data Models

| Entity | Field | Type | Constraints |
|---|---|---|---|
| Access cookie payload | `version` | `1` | Supports future invalidation changes. |
| Access cookie payload | `issuedAt` | `number` | Unix milliseconds set by server. |
| Access cookie payload | `expiresAt` | `number` | Eight hours after `issuedAt`. |
| Access cookie payload | `signature` | `string` | HMAC-SHA-256 signature; stored alongside payload, not in JavaScript storage. |
| Environment | `PRESENT_ACCESS_CODE_SECRET` | `string` | Required server-only secret for rotating code derivation. |
| Environment | `PRESENT_ACCESS_SESSION_SECRET` | `string` | Required server-only secret for cookie signing. |
| Local session | `id` | `string` | New simplified sessions use `camcheck_<YYYY-MM-DD>`. |
| Local session | `meetingId` | `"camcheck"` | Legacy internal field; never rendered as a Zoom ID. |
| Local session | `rosterNames` | `string[]` | New simplified sessions always use an empty array. |

## Out of Scope

- OS-1: Individual accounts, Google OAuth, magic links, roles, and audit trails.
- OS-2: Shared student/session state, Supabase, realtime collaboration, and data
  migration to a backend.
- OS-3: Password reset, invitations, self-service code retrieval, or emailing codes.
- OS-4: Rate limiting backed by a database or third-party service. The twelve-
  character HMAC code and generic failures are the pilot protection; Vercel
  platform protections may be configured separately.
- OS-5: Meeting-ID entry, roster management, multiple same-day sessions, and Zoom
  integrations.
- OS-6: Any visual redesign beyond the minimal new access and start pages.

## Implementation Sequence

1. Add pure, server-only code and cookie helpers with unit tests for current
   window validation, cookie expiration, tampering, and safe redirects.
2. Add the access API route, middleware, access screen, `.env.example`, and a
   local code-generation helper that is not exposed by the application.
3. Simplify the start/session creation flow and preserve compatibility with
   existing current local sessions.
4. Update workbook naming, docs, Playwright coverage, and deployment runbook.
5. Run unit tests, lint, typecheck, production build, and an end-to-end access
   plus workflow test before deploying to Vercel.
