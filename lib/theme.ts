import { STORAGE, type ThemeName } from "@/lib/domain";

export function readStoredTheme(): ThemeName {
  if (typeof window === "undefined") return "night";
  try {
    const raw = localStorage.getItem(STORAGE.settings);
    if (!raw) return "night";
    const parsed = JSON.parse(raw) as { theme?: unknown };
    return parsed.theme === "day" ? "day" : "night";
  } catch {
    return "night";
  }
}

export function applyTheme(theme: ThemeName): void {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "night");
  root.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "night" ? "#070B10" : "#E6EEF2");
}

export const themeBootScript = `(function(){try{var t="night";var raw=localStorage.getItem("${STORAGE.settings}");if(raw){var p=JSON.parse(raw);if(p&&p.theme==="day")t="day";}var r=document.documentElement;if(t==="day")r.classList.remove("dark");else r.classList.add("dark");r.dataset.theme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t==="night"?"#070B10":"#E6EEF2");}catch(e){}})();`;
