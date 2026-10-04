"use client";

import { useSyncExternalStore } from "react";

const THEME_KEY = "present:theme";

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeToTheme, readTheme, () => false);

  const toggle = () => {
    const nextDark = !dark;
    document.documentElement.classList.toggle("dark", nextDark);
    window.localStorage.setItem(THEME_KEY, nextDark ? "dark" : "light");
    window.dispatchEvent(new Event("present-theme-change"));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? "Use light theme" : "Use dark theme"}
      title={dark ? "Use light theme" : "Use dark theme"}
      className="inline-flex h-9 min-w-9 items-center justify-center rounded-[9px] border border-border-strong bg-bg px-2.5 text-sm font-semibold text-text-2 transition hover:bg-surface focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-tint"
    >
      <span aria-hidden="true">{dark ? "☀" : "☾"}</span>
      <span className="sr-only">{dark ? "Light theme" : "Dark theme"}</span>
    </button>
  );
}

function subscribeToTheme(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener("present-theme-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("present-theme-change", callback);
  };
}

function readTheme(): boolean {
  return document.documentElement.classList.contains("dark");
}
