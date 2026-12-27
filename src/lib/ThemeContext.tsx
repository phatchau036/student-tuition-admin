"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";

type Theme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "light",
  toggleTheme: () => {},
  setTheme: () => {},
});

const STORAGE_KEY = "app_theme";
const themeListeners = new Set<() => void>();

function notifyThemeListeners(): void {
  themeListeners.forEach((listener) => listener());
}

function applyThemeToDoc(theme: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "dark") root.classList.add("dark");
  else root.classList.remove("dark");
}

function readClientTheme(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

function getServerTheme(): Theme {
  return "light";
}

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      themeListeners.delete(listener);
    };
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) listener();
  };
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const onMediaChange = () => {
    try {
      if (!window.localStorage.getItem(STORAGE_KEY)) listener();
    } catch {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  mq.addEventListener?.("change", onMediaChange);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
    mq.removeEventListener?.("change", onMediaChange);
  };
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // useSyncExternalStore đảm bảo SSR & lần hydrate đầu luôn là "light" (chống React error #418)
  const theme = useSyncExternalStore(subscribeTheme, readClientTheme, getServerTheme);

  useEffect(() => {
    applyThemeToDoc(theme);
  }, [theme]);

  const setTheme = useCallback((newTheme: Theme) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, newTheme);
    } catch {
      /* Bỏ qua nếu trình duyệt chặn localStorage */
    }
    applyThemeToDoc(newTheme);
    notifyThemeListeners();
  }, []);

  const toggleTheme = useCallback(() => {
    const next: Theme = readClientTheme() === "dark" ? "light" : "dark";
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* Bỏ qua nếu trình duyệt chặn localStorage */
    }
    applyThemeToDoc(next);
    notifyThemeListeners();
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
