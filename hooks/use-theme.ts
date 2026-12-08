"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

/**
 * The theme is the "dark" class on <html>. The inline script in app/layout.tsx
 * sets it before the first paint from the saved choice or the system setting;
 * everything else reads it here, so it works on server-rendered pages too.
 */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

function current(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function useTheme(): Theme {
  return useSyncExternalStore<Theme>(subscribe, current, () => "light");
}

/** Switches the theme and remembers the choice on this computer. */
export function setTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Private windows may refuse storage; the switch still works for this visit.
  }
}
