export interface Theme {
  value: string;
  name: string;
  colour: string;
}

/** The colour themes in globals.css, and a colour that stands for each in the Ctrl K menu */
export const themes: Theme[] = [
  { value: "platinum", name: "Platinum", colour: "#9ca3af" },
  { value: "blue", name: "Blue", colour: "#3b82f6" },
  { value: "red", name: "Red", colour: "#ef4444" },
  { value: "orange", name: "Orange", colour: "#f97316" },
  { value: "green", name: "Green", colour: "#84cc16" },
  { value: "cyber", name: "Cyberpunk", colour: "#cab40e" },
  { value: "sunset", name: "Sunset", colour: "#ec4899" },
];

export const currentTheme = () => document.body.dataset.theme!;

export function setTheme(value: string) {
  document.body.dataset.theme = value;
  try {
    localStorage.setItem("data-theme", value);
  } catch {
    // Then it lasts until the next page
  }
}
