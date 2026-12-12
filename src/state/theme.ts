export type Theme = "light" | "dark";

const STORAGE_KEY = "theme";
const listeners = new Set<(theme: Theme) => void>();

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/** Initial theme: saved choice, then v1's "darkMode" flag, then the OS preference. */
export function initialTheme(): Theme {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === "light" || saved === "dark") return saved;
  const legacy = localStorage.getItem("darkMode");
  if (legacy === "true") return "dark";
  if (legacy === "false") return "light";
  return matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function setTheme(theme: Theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  if (persist) localStorage.setItem(STORAGE_KEY, theme);
  listeners.forEach((listener) => listener(theme));
}

export function onThemeChange(listener: (theme: Theme) => void) {
  listeners.add(listener);
}
