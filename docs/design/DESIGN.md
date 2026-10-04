# Present — Design Guide

The chosen design is **"Combined"**: concept 3 (Next-Action Queue) for the
overall style, search bar, and student detail panel, plus the Ops Console's
student table, waiting room queue, and removal log.

- Reference markup: `docs/design/camcheck-reference.html`. It is a design-tool
  file (it expects a `support.js` runtime and uses `{{ }}` template holes), so
  it won't open cleanly in a browser. **Read it for layout, spacing, colors,
  and copy**, then rebuild it as React components with Tailwind. Do not ship
  or import it.
- The mockup shows the **LTF's view** at 7:38 PM with fake students.

## Local pilot differences (Phase 0)
The pilot is single-user with no sign-in (see SPEC, "Current phase: local
pilot"). Compared with the mockup:
- **Header:** no user or partner names. Show a "Settings" icon button and, in
  practice mode, an amber "PRACTICE" badge next to the wordmark.
- **Student table:** drop the Owner part of the last column (it's just the
  action button). Drop the "Mine" filter tab.
- **Waiting room card:** drop "· SK" owner text; bulk checkboxes are shown.
- **Hint:** a one-time dismissible tip under the search band: "Keep Present
  in its own window beside Zoom so alerts arrive on time."
- **Screens:** only Start/Resume session, CamCheck, and the Settings and End
  session dialogs. Sign in, No access, Staff, and Session Exports are
  Phase 1.

## Page layout (CamCheck, desktop)
Target width 1280–1440px. Must stay usable down to 1024px (below ~1180px the
detail panel becomes a slide-over drawer). Phones are out of scope.

```
┌ Header (56px) ─ Present · CamCheck pill ········· meeting · clock · Sound · user ┐
├ Search band ─ "Search or add a student" bar (760px, centered) + status chips 1–5 ┤
├───────────────────────────────────────────────┬──────────────────────────────────┤
│ Filter tabs (All · In workflow · Waiting room │ Selected student panel (500px)   │
│   · Mine · Exception · Removed)               │  name, status line, countdown    │
│ Student table (sorted by urgency)             │  step tracker (6 steps)          │
│                                               │  message card + Copy / Sent      │
│ ┌ Waiting room queue ┐ ┌ Removal log ┐        │  Mark exception · Resolved       │
│ └────────────────────┘ └─────────────┘        │  Quick replies                   │
└───────────────────────────────────────────────┴──────────────────────────────────┘
```

- Body padding 18px 32px 24px; column gap 20px.
- **Empty detail panel** (nothing selected): "Select a student or add one
  above." **Empty table**: "No students flagged yet. Type a name above to add
  one."

## Color tokens (light, primary)
| Token | Hex | Use |
|---|---|---|
| bg | `#FFFFFF` | page |
| surface | `#F8F9FB` | search band, detail panel, table header |
| subtle | `#F2F4F7` | filter track, secondary buttons, kbd |
| border | `#EAECF0` | cards, dividers |
| border-strong | `#D0D5DD` | inputs, outline buttons |
| text | `#101828` | primary text |
| text-2 | `#344054` | body text |
| text-muted | `#475467` | labels, meta |
| placeholder | `#667085` | placeholders, counts |
| accent | `#0E7C74` | primary buttons, focus ring, icons (white text on it) |
| accent-hover | `#095E58` | |
| accent-tint | `#E6F4F2` | active nav pill bg (text `#0B5F59`) |
| selected-row | `#F0FAF8` | selected table row |

Status tones (text / background):
| Tone | Text | Bg | Meaning |
|---|---|---|---|
| red | `#B42318` | `#FEE4E2` | due now, removal decision, moving vehicle deadline (pulse) |
| amber | `#93370D` | `#FEF0C7` | prompted / waiting / flagged; `:XX` highlight |
| purple | `#5925DC` | `#EBE9FE` | waiting room (solid button `#5925DC`, card bg `#FAFAFF`, border `#D9D6FE`) |
| green | `#067647` | `#DCFAE6` | resolved (outline button border `#75E0A7`) |
| blue | `#175CD3` | `#D1E9FF` | Exception |
| gray | `#475467` | `#EAECF0` | removed |

Dark theme (toggle): derive from the Ops Console concept — bg `#0D1117`,
surface `#161B22`, border `#30363D`, text `#E6EDF3`, muted `#9DA7B3`; tones
red `#FF7B72`, amber `#E3B341`, purple `#D2A8FF`, green `#56D364`, blue
`#79C0FF`, gray `#9DA7B3` on ~15% tinted backgrounds. Keep text contrast
≥ 4.5:1.

## Type
- **IBM Plex Sans** (400/500/600/700) for all UI text. **IBM Plex Mono**
  (500/600) for timers, `:XX` marks, clock, meeting IDs, kbd hints, removal
  log lines. Load with `next/font/google`.
- Sizes: page title/student name 22px/700 · section titles 14px/700 · body
  13–14px · table header 11px/600 uppercase, 0.06em tracking · table timer
  19px mono · detail countdown 30px mono · header clock 20px mono.

## Shape & spacing
- Radius: cards 14px, detail panel 16px, buttons 8–10px, pills/tabs 999px.
- Buttons ≥ 34px tall in the table, ≥ 40px elsewhere; primary = accent fill,
  white text; secondary = white with `border-strong`.
- Search bar: 54px tall, 14px radius, soft shadow
  (`0 1px 2px rgba(16,24,40,.06), 0 4px 12px rgba(16,24,40,.06)`).
- Pulse (red, urgent only): opacity 1 → 0.5 → 1 over 1.4s. Respect
  `prefers-reduced-motion` (no pulse; keep the red).

## Components
**Header:** "Present" wordmark · "CamCheck" active pill (no other nav in MVP)
· meeting ID + date · live clock (h:mm:ss AM/PM, mono) · "Sound on/off" pill
(green when on; the "Enable sound alerts" button until clicked) · signed-in
name + role, and the partner ("Ari R. (LTF) · with Sam K. (TFM)").

**Search / quick-add bar:** label "Search or add a student". Typing filters
the table live. Enter on a name with no exact match adds the student and
shows the status chips; near-match asks "Same person?". `/` focuses it from
anywhere (not while typing in another field). Status chips show number keys
1–5: Off camera, Out of frame, Phone, Moving vehicle, Distracted. Choose one
reason; Enter confirms.

**Filter tabs:** segmented control with counts; active tab white with shadow.

**Student table columns** (grid `2fr 1.5fr 1.25fr 1.2fr 0.7fr 1.55fr`, rows
50px): Student (name + "1st flag"/"2nd flag"/"New"/"Exception" meta) · Status ·
Stage pill (tone colored) · Next (e.g. "Prompt 2 due", "Admit at :40") ·
Timer (mono, tone colored; "now" when due; overdue shows "+0:12" in red) ·
Owner/action ("You" or initials, plus the one primary action button when
it's yours). Clicking a row selects it. Sort: overdue first, then soonest
timer, then flagged-no-timer, then resolved/Exception/removed at the bottom.

**Selected student panel:** name, "status · Nth flag · last step time",
countdown top-right (mono 30px, "until Prompt 2"), step tracker bars
(done = accent, current = amber, upcoming = border) for Flagged → Prompt 1 →
Prompt 2 → Waiting room → Return → Outcome (vehicle path hides Waiting room
and Return). Message card: title ("Prompt 2 · ready to send"), the message
rendered with `:XX` as a highlighted, clickable/editable chip, "Copy message"
(primary) and "Sent · start 3:00" (secondary). The staff hint (Prompt 1 only)
sits under the message in small muted text. Then "Mark exception" and
"Resolved" (and "Remove now (safety)" for Moving vehicle, "Remove" after
return). Then "Student replied? Quick replies" rows with "Copy reply".

**Waiting room queue card** (purple): each waiting student with reason, admit
time, owner, countdown; "Copy waiting room message" and "Mark admitted".
Managers get checkboxes for bulk admit.

**Removal log card:** mono lines "Removed: [Full name] at [h:mm AM/PM] ET —
[status]", "Copy for Slack thread" per line and "Copy all".

**Toasts:** top-right stack, max 3 visible, 6s, the student name bold, a
"View" action that selects the student. Sound: one short soft ping.

**Tab title:** `(N) Present — Action Needed` while N items are due for you;
plain `Present — CamCheck` otherwise.

## Screens not in the mockup (build in the same style, keep them simple)
(Pilot: build only Start/join session, Session settings, and End session.
The rest are Phase 1.)
- **Sign in:** centered card, "Sign in with Google" (or email magic link),
  "CodePath staff only."
- **No access:** "You don't have access to Present. Ask your Tech Fellow
  Manager." + sign out.
- **Start / join session:** Zoom Meeting ID input (digits, spaces allowed),
  today's date shown; managers see "Start session", others "Join"; optional
  "Paste class roster" (managers).
- **Session settings** (dialog): four timer lengths (Prompt 1, Prompt 2,
  Waiting room, Observe).
- **Staff** (managers): table of signed-in users with a role dropdown.
- **Session exports** (managers): list by meeting ID + date with Download.
- **End session:** confirm dialog; after ending, a banner "Session ended.
  Exporting in 9:12 · Reopen" for managers.
