import { describe, expect, it } from "vitest";

import { isLeaseActive, readLease } from "./useSingleTabGuard";

describe("single-tab lease", () => {
  it("reads a valid lease", () => {
    expect(readLease('{"tabId":"tab-1","updatedAt":1000}')).toEqual({
      tabId: "tab-1",
      updatedAt: 1000,
    });
  });

  it("rejects malformed leases", () => {
    expect(readLease("not-json")).toBeNull();
    expect(readLease('{"tabId":4,"updatedAt":1000}')).toBeNull();
  });

  it("expires a lease after the heartbeat grace period", () => {
    const lease = { tabId: "tab-1", updatedAt: 1_000 };
    expect(isLeaseActive(lease, 6_999)).toBe(true);
    expect(isLeaseActive(lease, 7_000)).toBe(false);
  });
});
