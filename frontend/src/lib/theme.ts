import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "accountable-theme";

/** Read the persisted theme from localStorage, defaulting to "light". */
export function getStoredTheme(): Theme {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark"
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}

/** Apply the theme to the document root and persist it in localStorage. */
export function applyTheme(theme: Theme): void {
  if (typeof document !== "undefined") {
    if (theme === "dark") {
      document.documentElement.dataset.theme = "dark";
    } else {
      delete document.documentElement.dataset.theme;
    }
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write errors in restricted environments
  }
}

/** Return the opposite theme. */
export function getNextTheme(current: Theme): Theme {
  return current === "dark" ? "light" : "dark";
}

/** React hook managing the active theme and synchronizing across tabs. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => getStoredTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) {
        const next: Theme = event.newValue === "dark" ? "dark" : "light";
        setTheme(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const toggle = useCallback(() => {
    setTheme((prev) => getNextTheme(prev));
  }, []);

  return { theme, setTheme, toggle };
}
