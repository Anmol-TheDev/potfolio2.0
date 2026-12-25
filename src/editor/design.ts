// What the visitor changed, and the CSS it becomes. A design is only numbers, such as
// { "projects.corners": 24 }, so it is easy to store, and later to share in a link.
import { parts, wholePage, type Control, type Part } from "./parts";

export type Design = Record<string, number>;

const DESIGN = "design";
/** Layout.astro puts this back before the first paint of the next page */
const CSS = "design-css";

const root = document.documentElement;
const sheet = document.querySelector<HTMLStyleElement>("#design") ?? document.createElement("style");
sheet.id = "design";
// The printed page is the resume, so it stays as it is
sheet.media = "screen";
document.head.append(sheet);

const controls = new Map<string, Control>(
  parts.flatMap((part) => part.controls.map((control) => [`${part.id}.${control.id}`, control] as const)),
);

function stored(): Design {
  try {
    const saved: Design = JSON.parse(sessionStorage.getItem(DESIGN) ?? "{}");
    return Object.fromEntries(
      Object.entries(saved).filter(([key, value]) => controls.has(key) && Number.isFinite(value)),
    );
  } catch {
    return {};
  }
}

let design = stored();
const listeners = new Set<() => void>();

const belongsTo = (part: Part, key: string) => key.startsWith(`${part.id}.`);

export const getDesign = () => design;
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The CSS of a design, with one rule for every selector */
export function toCss(from: Design) {
  const write = (wide: boolean) => {
    const rules = new Map<string, string[]>();
    for (const [key, value] of Object.entries(from)) {
      const control = controls.get(key)!;
      if (Boolean(control.wide) !== wide) continue;
      const lines = Object.entries(control.css(value)).map(([name, text]) => `  ${name}: ${text};`);
      rules.set(control.selector, [...(rules.get(control.selector) ?? []), ...lines]);
    }
    return [...rules].map(([selector, lines]) => `${selector} {\n${lines.join("\n")}\n}`).join("\n\n");
  };
  const wide = write(true);
  return [write(false), wide && `@media (min-width: 768px) {\n${wide.replace(/^(?=.)/gm, "  ")}\n}`]
    .filter(Boolean)
    .join("\n\n");
}

export const partCss = (part: Part) =>
  toCss(Object.fromEntries(Object.entries(design).filter(([key]) => belongsTo(part, key))));

function render() {
  const css = toCss(design);
  if (sheet.textContent !== css) sheet.textContent = css;
  root.classList.toggle("edited", Boolean(css));
  try {
    sessionStorage.setItem(DESIGN, JSON.stringify(design));
    sessionStorage.setItem(CSS, css);
  } catch {
    // Without storage the changes last until the next page
  }
  listeners.forEach((listener) => listener());
}

export function change(part: Part, control: Control, value: number) {
  design = { ...design, [`${part.id}.${control.id}`]: value };
  render();
}

/** Undoes one part, or everything */
export function reset(part?: Part) {
  design = part
    ? Object.fromEntries(Object.entries(design).filter(([key]) => !belongsTo(part, key)))
    : {};
  render();
}

/** The values of a part without the visitor's changes to it. The page never shows this state */
export function originals(part: Part): Record<string, number> {
  const still = document.createElement("style");
  still.textContent = "*, ::before, ::after { transition: none !important; }";
  document.head.append(still);
  sheet.textContent = toCss(
    Object.fromEntries(Object.entries(design).filter(([key]) => !belongsTo(part, key))),
  );

  const values = Object.fromEntries(
    part.controls.map((control) => {
      const target = document.querySelector(control.selector.replace(/:hover$/, ""));
      return [control.id, target ? control.read(getComputedStyle(target)) : control.min];
    }),
  );

  sheet.textContent = toCss(design);
  // Lets the page take on its look again before transitions are back
  void getComputedStyle(document.body).color;
  still.remove();
  return values;
}

export const elementOf = (part: Part) => document.querySelector<HTMLElement>(`[data-part="${part.id}"]`);
export const partsHere = () => parts.filter((part) => part === wholePage || elementOf(part));

// The accent depends on the background, so it follows the theme
new MutationObserver(render).observe(root, { attributeFilter: ["class"] });
new MutationObserver(render).observe(document.body, { attributeFilter: ["data-theme"] });
render();
