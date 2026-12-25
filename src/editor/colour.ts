// An accent colour from one number: the hue. Its lightness follows the background,
// so text in the accent stays readable in every theme.
type Rgb = [number, number, number];

const CONTRAST = 5.5;

function hslToRgb(hue: number, saturation: number, lightness: number): Rgb {
  const reach = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [channel(0), channel(8), channel(4)];
}

/** Relative luminance, as WCAG defines it */
function luminance(colour: Rgb) {
  const [r, g, b] = colour.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: Rgb, b: Rgb) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** Starts in the middle and moves away from the background until the text can be read */
export function accent(hue: number, background: Rgb): Rgb {
  const step = luminance(background) < 0.18 ? 0.01 : -0.01;
  let lightness = 0.5;
  let colour = hslToRgb(hue, 0.8, lightness);
  while (contrast(colour, background) < CONTRAST && lightness > 0 && lightness < 1) {
    lightness += step;
    colour = hslToRgb(hue, 0.8, lightness);
  }
  return colour;
}

export function hueOf([r, g, b]: Rgb) {
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  if (!range) return 0;
  const sector =
    max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return Math.round(sector * 60);
}

/** Reads a theme colour from globals.css, such as "249, 115, 22" */
export const themeColour = (name: string, style = getComputedStyle(document.body)) =>
  style.getPropertyValue(name).split(",").map(Number) as Rgb;
