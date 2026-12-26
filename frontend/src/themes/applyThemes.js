import { themes } from "./themes";

export function applyTheme(themeId) {
  const theme = themes[themeId];

  if (!theme) {
    console.error("Dantown theme not found:", themeId);
    return;
  }

  Object.entries(theme.colors).forEach(([key, value]) => {
    document.documentElement.style.setProperty(
      `--${key}`,
      value
    );
  });

  localStorage.setItem("dantown-theme", themeId);
}

export function loadSavedTheme() {
  const savedTheme =
    localStorage.getItem("dantown-theme") || "blueSpirit";

  applyTheme(savedTheme);
}