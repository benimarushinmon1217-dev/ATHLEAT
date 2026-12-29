"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type ThemePreference = "blue" | "wellness" | "dark";

type ThemeContextValue = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "athleat-theme";
const CHANGE_EVENT = "athleat-theme-change";

function isThemePreference(value: string | null): value is ThemePreference {
  return value === "blue" || value === "wellness" || value === "dark";
}

export function themeColorForPreference(preference: ThemePreference) {
  return {
    blue: "#F2F7FF",
    wellness: "#F9FBF8",
    dark: "#0B1424",
  }[preference];
}

export function updateThemeColorMeta(
  meta: Pick<HTMLMetaElement, "setAttribute"> | null,
  preference: ThemePreference,
) {
  meta?.setAttribute("content", themeColorForPreference(preference));
}

function applyTheme(preference: ThemePreference) {
  document.documentElement.dataset.theme = preference;
  document.documentElement.dataset.themePreference = preference;
  document.documentElement.classList.toggle("dark", preference === "dark");
}

function getSnapshot(): ThemePreference {
  const value = document.documentElement.dataset.themePreference ?? "blue";
  return isThemePreference(value) ? value : "blue";
}

function getServerSnapshot(): ThemePreference {
  return "blue";
}

export function subscribeToThemeChanges(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    applyTheme(isThemePreference(event.newValue) ? event.newValue : "blue");
    onChange();
  }

  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useSyncExternalStore(
    subscribeToThemeChanges,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    updateThemeColorMeta(
      document.querySelector('meta[name="theme-color"]'),
      preference,
    );
  }, [preference]);

  const value = useMemo(
    () => ({
      preference,
      setPreference(nextPreference: ThemePreference) {
        applyTheme(nextPreference);
        try {
          window.localStorage.setItem(STORAGE_KEY, nextPreference);
        } catch {
          // The active theme still applies for this session if storage is unavailable.
        }
        window.dispatchEvent(new Event(CHANGE_EVENT));
      },
    }),
    [preference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider.");
  }
  return context;
}

export const themeStorageKey = STORAGE_KEY;

export function resolveTheme(
  preference: ThemePreference | "light" | "system" | null,
  systemPrefersDark: boolean,
): ThemePreference {
  if (preference === null) return "blue";
  if (preference === "light") return "blue";
  if (preference === "system") {
    return systemPrefersDark ? "dark" : "blue";
  }
  return preference;
}
