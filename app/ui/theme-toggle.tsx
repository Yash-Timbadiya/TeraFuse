"use client";

import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Switches between light and dark and remembers the choice on this computer.
 * The class is first set by the inline script in app/layout.tsx; this component
 * only renders in the browser (the hub is loaded without SSR), so reading the
 * document while setting up state is safe.
 */
export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));

  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      // Private windows may refuse storage; the switch still works for this visit.
    }
    setDark(next);
  }

  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <Button variant="outline" size="icon" onClick={toggle} aria-label={label} title={label} aria-pressed={dark}>
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}
