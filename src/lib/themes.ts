/** The colour themes in globals.css, and a colour that stands for each */
export const themes = [
  { value: "platinum", name: "Platinum", colour: "#9ca3af" },
  { value: "blue", name: "Blue", colour: "#3b82f6" },
  { value: "red", name: "Red", colour: "#ef4444" },
  { value: "orange", name: "Orange", colour: "#f97316" },
  { value: "green", name: "Green", colour: "#84cc16" },
  { value: "cyber", name: "Cyberpunk", colour: "#cab40e" },
  { value: "sunset", name: "Sunset", colour: "#ec4899" },
];

export function setTheme(value: string) {
  document.body.dataset.theme = value;
  localStorage.setItem("data-theme", value);
}
