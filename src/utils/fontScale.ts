// App-wide readability scale preference ("standard" | "large")

export type AppFontScale = "standard" | "large";

export const FONT_SCALE_STORAGE_KEY = "socialflow_font_scale_v1";

export function loadFontScale(): AppFontScale {
  if (typeof window === "undefined") return "standard";
  try {
    const val = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
    return val === "large" ? "large" : "standard";
  } catch {
    return "standard";
  }
}

export function applyFontScaleToDom(scale: AppFontScale): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.fontScale = scale;
}

export function saveFontScale(scale: AppFontScale): void {
  applyFontScaleToDom(scale);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, scale);
  } catch {
    // ignore
  }
}
