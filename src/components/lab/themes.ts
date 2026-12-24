import css from "@/globals.css?raw";

const themes = ["red", "orange", "cyber", "green", "blue", "platinum", "sunset"];

// Reads the colours of a theme from globals.css. Orange has no block of its
// own there, because it is the default.
const [light, dark] = css.split(".dark {");
const palette = (mode: string, theme: string) => {
  const block = mode.split(`[data-theme="${theme}"]`)[1] ?? mode;
  return ["color-fill", "color-button-muted", "color", "color-text-base"].map(
    (name) => `rgb(${block.split(`--${name}:`)[1].split(";")[0]})`,
  );
};

const half = (mode: string, theme: string, y: number) => {
  const [fill, card, hue, text] = palette(mode, theme);
  return `<g transform="translate(0 ${y})">
    <path fill="${fill}" d="M0 0h96v64H0z"/>
    <rect x="10" y="11" width="76" height="42" rx="9" fill="${card}"/>
    <circle cx="29" cy="32" r="11" fill="${hue}"/>
    <path stroke="${text}" stroke-width="5" stroke-linecap="round" d="M50 26h26M50 38h14"/>
  </g>`;
};

/** A tiny drawing of the site in each theme: light on top, dark below */
export const themeImages = themes.map((theme) => {
  const drawing = half(light, theme, 0) + half(dark, theme, 64);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 128">${drawing}</svg>`;
  return { alt: theme, src: `data:image/svg+xml,${encodeURIComponent(svg)}` };
});
