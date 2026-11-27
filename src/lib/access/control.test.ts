import { describe, expect, it } from "vitest";

import {
  ACCESS_CODE_LENGTH,
  ACCESS_CODE_OVERLAP_MS,
  ACCESS_CODE_WINDOW_MS,
  ACCESS_SESSION_MS,
  createAccessCode,
  createAccessSession,
  safeInternalPath,
  verifyAccessCode,
  verifyAccessSession,
} from "./control";

const codeSecret = "test-code-secret";
const sessionSecret = "test-session-secret";
const now = Date.UTC(2026, 10, 23, 10, 15, 0);

describe("hosted access gate", () => {
  it("creates a stable twelve-character code for each six-hour window", async () => {
    const code = await createAccessCode(codeSecret, now);

    expect(code).toMatch(new RegExp(`^[A-Z2-7]{${ACCESS_CODE_LENGTH}}$`));
    expect(await createAccessCode(codeSecret, now + 5 * 60 * 1_000)).toBe(code);
    expect(await createAccessCode(codeSecret, now + ACCESS_CODE_WINDOW_MS)).not.toBe(code);
    expect(await verifyAccessCode(code.toLowerCase(), codeSecret, now)).toBe(true);
    expect(await verifyAccessCode("NOT-A-VALID-CODE", codeSecret, now)).toBe(false);
  });

  it("signs an eight-hour cookie and rejects tampering or expiry", async () => {
    const token = await createAccessSession(sessionSecret, now);

    expect(await verifyAccessSession(token, sessionSecret, now + ACCESS_SESSION_MS - 1)).toBe(true);
    expect(await verifyAccessSession(token, sessionSecret, now + ACCESS_SESSION_MS)).toBe(false);
    expect(await verifyAccessSession(`${token}x`, sessionSecret, now)).toBe(false);
  });

  it("accepts the previous code only during the 15 minutes after rotation", async () => {
    const boundary = Math.ceil(now / ACCESS_CODE_WINDOW_MS) * ACCESS_CODE_WINDOW_MS;
    const previous = await createAccessCode(codeSecret, boundary - 1);
    const current = await createAccessCode(codeSecret, boundary);
    const older = await createAccessCode(codeSecret, boundary - ACCESS_CODE_WINDOW_MS - 1);

    expect(await verifyAccessCode(previous, codeSecret, boundary - 1)).toBe(true);
    expect(await verifyAccessCode(previous, codeSecret, boundary)).toBe(true);
    expect(await verifyAccessCode(current, codeSecret, boundary)).toBe(true);
    expect(await verifyAccessCode(older, codeSecret, boundary)).toBe(false);
    expect(await verifyAccessCode(previous, codeSecret, boundary + ACCESS_CODE_OVERLAP_MS - 1)).toBe(true);
    expect(await verifyAccessCode(previous, codeSecret, boundary + ACCESS_CODE_OVERLAP_MS)).toBe(false);
    expect(await verifyAccessCode(current, codeSecret, boundary + ACCESS_CODE_OVERLAP_MS)).toBe(true);
  });

  it("allows only internal destinations", () => {
    expect(safeInternalPath("/camcheck")).toBe("/camcheck");
    expect(safeInternalPath("https://example.com")).toBe("/");
    expect(safeInternalPath("/camcheck?next=https://example.com")).toBe("/");
  });
});
