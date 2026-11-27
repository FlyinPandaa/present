import { describe, expect, it } from "vitest";

import { formatForChatPaste } from "./clipboard";

describe("formatForChatPaste", () => {
  it("removes template line wraps while preserving paragraph spacing", () => {
    expect(
      formatForChatPaste(
        "Hi there! I noticed your camera is off and just wanted\nto check in with you!\n😄 Having cameras on is an important soft skill we strive to build in this\nclass, and is a requirement.",
      ),
    ).toBe(
      "Hi there! I noticed your camera is off and just wanted to check in with you! 😄 Having cameras on is an important soft skill we strive to build in this class, and is a requirement.",
    );
  });

  it("keeps intentional paragraph breaks and list items", () => {
    expect(
      formatForChatPaste(
        "Welcome back!\n\nPlease confirm:\n- Camera on\n- In frame\n\nThank you!",
      ),
    ).toBe(
      "Welcome back!\n\nPlease confirm:\n- Camera on\n- In frame\n\nThank you!",
    );
  });
});
