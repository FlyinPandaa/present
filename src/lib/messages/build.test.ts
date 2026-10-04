import { describe, expect, it } from "vitest";

import type { Student } from "../store/model";
import { QUICK_REPLIES } from "./templates";
import {
  buildMoveNotice,
  buildPrompt1,
  buildPrompt2,
  buildRemovalMessage,
  buildReturnMessage,
  buildWaitingRoomMessage,
  deadlineMark,
  defaultTemplateStatus,
  formatMinuteMark,
} from "./build";

describe("official messages", () => {
  it("builds every message exactly for a sample student", () => {
    expect(buildPrompt1("off_camera")).toMatchInlineSnapshot(`
      "Hi there! I noticed your camera is off and just wanted to check in with you!
      😄 Having cameras on is an important soft skill we strive to build in this
      class, and is a requirement. Would you be able to turn your camera on, in
      order to stay with us?"
    `);
    expect(buildPrompt1("out_of_frame")).toMatchInlineSnapshot(`
      "Hi there! We noticed you're not fully visible on camera right now - just
      wanted to check in with you! 😄 Being present and engaged is something we're
      working on together as a class skill, and it really helps create that
      collaborative learning environment we're going for. Would you mind making
      sure you're fully visible and staying present with us?"
    `);
    expect(buildPrompt1("phone")).toMatchInlineSnapshot(`
      "Hi there! We noticed you're calling in from a phone and wanted to check in!
      😄 In order to be on the same page as your peers & fully participate in
      session today, you'll need to call in from a computer. Would you be able to
      call in again on your computer, in order to stay with us?"
    `);
    expect(buildPrompt1("moving_vehicle")).toMatchInlineSnapshot(`
      "Hello!

      It looks like you are on the move in a vehicle currently.

      We ask that you please exit the Zoom currently and then rejoin once you are
      able to fulfill Codepath's standards of engagement for being in this space:

      - Cameras on + visible in frame
      - Calling in from a computer
      - Calling in from a singular, stable location

      Thank you!"
    `);
    expect(buildPrompt1("distracted")).toBe(buildPrompt1("out_of_frame"));
    expect(buildPrompt2("Lex", "off_camera", ":07")).toMatchInlineSnapshot(`
      "Hi Lex! Popping this message here once more:

      Hi there! I noticed your camera is off and just wanted to check in with you!
      😄 Having cameras on is an important soft skill we strive to build in this
      class, and is a requirement. Would you be able to turn your camera on, in
      order to stay with us?

      If I don't hear from you or see a change by the :07 mark, I'll be moving you
      to the waiting room for a few minutes to get your attention!"
    `);
    expect(buildPrompt2("Lex", "moving_vehicle", ":07")).toMatchInlineSnapshot(`
      "Hi Lex! Popping this message here once more:

      Hello!

      It looks like you are on the move in a vehicle currently.

      We ask that you please exit the Zoom currently and then rejoin once you are
      able to fulfill Codepath's standards of engagement for being in this space:

      - Cameras on + visible in frame
      - Calling in from a computer
      - Calling in from a singular, stable location

      Thank you!

      If I don't see a change by the :07 mark, I'll need to remove you from the
      session for the day!"
    `);
    expect(buildMoveNotice("Lex")).toMatchInlineSnapshot(`
      "Hi Lex! Since I haven't gotten a response from you yet, I'm moving you to
      the waiting room now. This'll hopefully grab your attention and give you a
      few minutes to get ready to fulfill the standards of engagement for this
      space!"
    `);
    expect(buildWaitingRoomMessage(":12")).toMatchInlineSnapshot(`
      "Hi waiting room! If you are placed here, you have been momentarily removed
      from session because you may not have fulfilled one or more of Codepath's
      standards of engagement in this space:

      - Cameras on + visible in frame
      - Calling in from a computer
      - Calling in from a singular, stable location

      You were placed in this room after Codepathers attempted to reach out to you
      at least 2 times.

      Don't worry! You'll get re-admitted, and get the chance to fulfill these
      standards of engagement before you get fully removed from the day. The time
      of re-admit is the :12 mark. Please use this time to get fully settled in &
      ready to participate when you're back in our space!"
    `);
    expect(buildReturnMessage(":15")).toMatchInlineSnapshot(`
      "Hi there and welcome back! I'm re-boosting my ask above - would you be able
      to take a look and see if you can adjust in order to stay with us today?

      If I don't receive a response or see a change by the :15 mark, I'll need to
      remove you from session for the day, which will prevent you from rejoining
      and will likely cause you to incur an absence.

      We want you here - so let's get green on the standards of engagement
      together! 🧡"
    `);
    expect(buildRemovalMessage("Lex")).toMatchInlineSnapshot(`
      "Hi Lex, since I haven't been able to get in contact with you, I'll be
      going ahead and removing you from the session now. I hope to see you again
      next session! 🧡"
    `);
    expect(QUICK_REPLIES).toMatchInlineSnapshot(`
      [
        {
          "id": "stepped_away",
          "label": "I stepped away briefly",
          "message": "Thank you for the response! As a reminder, if you need to step away for any
      reason, please exit the Codepath space entirely - you're able to rejoin when
      you are back at your keyboard, present + engaged once more!",
        },
        {
          "id": "camera_not_working",
          "label": "My camera isn't working",
          "message": "Thank you for letting me know! Since we do ask that students be cams on
      while they're in our space, I'd like to work together with you to see if we
      can figure out a way to keep you here today. Do you think you could join the
      meeting with your laptop + phone, and have your phone serve as your webcam
      for today?",
        },
        {
          "id": "exemption_request",
          "label": "Can I get an exemption?",
          "message": "I completely understand, and I really appreciate you making the effort to be
      here! We hold the same engagement standards across our learning spaces so
      everyone has the opportunity to be on the same page for participation,
      collaboration, and connection with their learning community.

      We'd love to have you stay if you're able to meet the engagement standards.
      If not, you can utilize one of your absences for today, or you can take some
      time to step away to set up your environment and re-join us after!",
        },
      ]
    `);
  });

  it("rounds deadline marks up and rolls over the hour", () => {
    expect(formatMinuteMark("2026-09-30T07:42:00.000Z")).toBe(":42");
    expect(formatMinuteMark("2026-09-30T07:42:00.001Z")).toBe(":43");
    expect(deadlineMark("2026-09-30T07:58:30.000Z", 180)).toBe(":02");
  });

  it("defaults multi-status vehicle cases to the vehicle template", () => {
    const student = {
      statuses: ["off_camera", "moving_vehicle"],
      templateStatus: "off_camera",
    } as Student;
    expect(defaultTemplateStatus(student)).toBe("moving_vehicle");
  });
});
