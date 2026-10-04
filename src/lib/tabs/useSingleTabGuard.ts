"use client";

import { useEffect, useRef, useState } from "react";

export const TAB_LEASE_KEY = "present:activeTab";
const HEARTBEAT_MS = 2_000;
const LEASE_STALE_MS = 6_000;

type TabMode = "checking" | "owner" | "readonly";

type TabLease = {
  tabId: string;
  updatedAt: number;
};

export function useSingleTabGuard(): TabMode {
  const tabId = useRef<string>("");
  const [mode, setMode] = useState<TabMode>("checking");

  useEffect(() => {
    tabId.current ||= globalThis.crypto.randomUUID();
    const id = tabId.current;

    const claimIfAvailable = () => {
      const now = Date.now();
      const current = readLease(localStorage.getItem(TAB_LEASE_KEY));

      if (current && current.tabId !== id && isLeaseActive(current, now)) {
        setMode("readonly");
        return;
      }

      localStorage.setItem(
        TAB_LEASE_KEY,
        JSON.stringify({ tabId: id, updatedAt: now } satisfies TabLease),
      );
      const claimed = readLease(localStorage.getItem(TAB_LEASE_KEY));
      setMode(claimed?.tabId === id ? "owner" : "readonly");
    };

    const maintainLease = () => {
      const now = Date.now();
      const current = readLease(localStorage.getItem(TAB_LEASE_KEY));

      if (current?.tabId === id) {
        localStorage.setItem(
          TAB_LEASE_KEY,
          JSON.stringify({ tabId: id, updatedAt: now } satisfies TabLease),
        );
        setMode("owner");
      } else if (!current || !isLeaseActive(current, now)) {
        claimIfAvailable();
      } else {
        setMode("readonly");
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === TAB_LEASE_KEY) {
        maintainLease();
      }
    };

    const releaseLease = () => {
      const current = readLease(localStorage.getItem(TAB_LEASE_KEY));
      if (current?.tabId === id) {
        localStorage.removeItem(TAB_LEASE_KEY);
      }
    };

    claimIfAvailable();
    const intervalId = window.setInterval(maintainLease, HEARTBEAT_MS);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("beforeunload", releaseLease);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("beforeunload", releaseLease);
      releaseLease();
    };
  }, []);

  return mode;
}

export function readLease(value: string | null): TabLease | null {
  if (!value) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "tabId" in parsed &&
      "updatedAt" in parsed &&
      typeof parsed.tabId === "string" &&
      typeof parsed.updatedAt === "number"
    ) {
      return { tabId: parsed.tabId, updatedAt: parsed.updatedAt };
    }
  } catch {
    return null;
  }

  return null;
}

export function isLeaseActive(lease: TabLease, now: number): boolean {
  return now - lease.updatedAt < LEASE_STALE_MS;
}
