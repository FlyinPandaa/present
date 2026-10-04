import { describe, expect, it } from "vitest";

import {
  formatCountdown,
  getLocalDateKey,
  getSessionAutoEndAt,
  sessionIdFor,
} from "./time";

describe("session time helpers", () => {
  it("creates a local calendar date key", () => {
    expect(getLocalDateKey(new Date(2026, 8, 30, 23, 59))).toBe("2026-09-30");
  });

  it("formats a countdown without showing negative time", () => {
    expect(formatCountdown(70_001)).toBe("1:11");
    expect(formatCountdown(-1)).toBe("0:00");
  });

  it("creates the composite session identifier", () => {
    expect(sessionIdFor(" 123 456 7890 ", "2026-09-30")).toBe(
      "123 456 7890_2026-09-30",
    );
  });

  it("uses the persisted auto-end deadline or falls back to three hours after start", () => {
    expect(
      getSessionAutoEndAt({ startedAt: "2026-10-01T01:00:00.000Z" }),
    ).toBe("2026-10-01T04:00:00.000Z");
    expect(
      getSessionAutoEndAt({
        startedAt: "2026-10-01T01:00:00.000Z",
        autoEndAt: "2026-10-01T05:00:00.000Z",
      }),
    ).toBe("2026-10-01T05:00:00.000Z");
  });
});
