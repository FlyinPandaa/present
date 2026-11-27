# Hosted pilot setup

This guide prepares Present for a small, password-gated Vercel pilot. It does
not create a deployment or centralize student records: each browser still keeps
its session data locally.

## Before deployment

Create two strong secrets. Run this command twice and save each result in a
password manager:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Use the first value for `PRESENT_ACCESS_CODE_SECRET` and the second for
`PRESENT_ACCESS_SESSION_SECRET`. Never commit either value.

For local testing of the gate itself, add both values to `.env.local`. The
included `.env.example` shows the required names. Local development without
those values remains open so contributors can work without a shared secret.

## Vercel configuration

When the pilot is ready to deploy, add both environment variables to the Vercel
project for the intended Preview and Production environments. Then deploy the
repository normally. The app redirects visitors to `/access` until they enter
the current code.

## Sharing the current code

With `PRESENT_ACCESS_CODE_SECRET` available in the shell, run:

```powershell
npm run access-code
```

The command prints the twelve-character access code for the current UTC
six-hour window. Share it only with approved pilot participants. The code
rotates at 00:00, 06:00, 12:00, and 18:00 UTC. A successful entry creates an
eight-hour browser session, so participants do not need to re-enter the code
after every rotation.

For 15 minutes after each rotation, both the previous code and the new code
work. After that overlap, only the current code is accepted. The CLI prints
only the current code. A browser session still expires eight hours after
sign-in; the overlap does not extend existing sessions.

## Pilot boundary

The access code is a lightweight gate for a controlled pilot, not identity or
role-based access control. Get organization approval before placing real
student information in a hosted workflow.
