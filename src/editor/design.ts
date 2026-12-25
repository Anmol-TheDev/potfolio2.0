// What the visitor changed, and how it gets on the page. A design is only numbers and names,
// such as { values: { "projects.corners": 24 }, order: { "projects/cards": ["DealAmaze", …] } },
// so it is easy to store, to undo, and later to share in a link.
import { parts, wholePage, type Control, type Part } from "./parts";

export interface Design {
  values: Record<string, number>;
  /** For every list that was rearranged: its items from first to last */
  order: Record<string, string[]>;
}

/** Layout.astro puts both back before the first paint of the next page */
const DESIGN = "design";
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
    const { values = {}, order = {} }: Partial<Design> = JSON.parse(sessionStorage.getItem(DESIGN) ?? "{}");
    return {
      values: Object.fromEntries(
        Object.entries(values).filter(([key, value]) => controls.has(key) && Number.isFinite(value)),
      ),
      order: Object.fromEntries(Object.entries(order).filter(([, names]) => Array.isArray(names))),
    };
  } catch {
    return { values: {}, order: {} };
  }
}

let design = stored();
const listeners = new Set<() => void>();

export const getDesign = () => design;
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const isEdited = ({ values, order }: Design) =>
  Object.keys(values).length + Object.keys(order).length > 0;

/** "projects.corners" and "projects/cards" both belong to projects */
const belongsTo = (part: Part, key: string) => key.split(/[./]/)[0] === part.id;
const only = <T>(record: Record<string, T>, keep: (key: string) => boolean): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([key]) => keep(key)));
const without = (part: Part, from: Design): Design => ({
  values: only(from.values, (key) => !belongsTo(part, key)),
  order: only(from.order, (key) => !belongsTo(part, key)),
});

export const isPartEdited = (part: Part) =>
  [...Object.keys(design.values), ...Object.keys(design.order)].some((key) => belongsTo(part, key));

// ─── CSS ─────────────────────────────────────────────────────────────────────

/** The CSS of a design, with one rule for every selector */
function toCss(values: Design["values"]) {
  const write = (wide: boolean) => {
    const rules = new Map<string, string[]>();
    for (const [key, value] of Object.entries(values)) {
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

export const partCss = (part: Part) => toCss(only(design.values, (key) => belongsTo(part, key)));

// ─── Showing it ──────────────────────────────────────────────────────────────

/** Puts the lists in order. What moves, slides to its new place */
function arrange(order: Design["order"]) {
  const items = [...document.querySelectorAll<HTMLElement>("[data-list] > *")];
  const before = items.map((item) => item.getBoundingClientRect());
  if (!window.arrange(order) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  items.forEach((item, i) => {
    const { left, top } = item.getBoundingClientRect();
    const [x, y] = [before[i].left - left, before[i].top - top];
    if (x || y)
      item.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], {
        duration: 300,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
  });
}

function paint() {
  const css = toCss(design.values);
  if (sheet.textContent !== css) sheet.textContent = css;
  return css;
}

function render() {
  const css = paint();
  arrange(design.order);
  root.classList.toggle("edited", isEdited(design));
  try {
    sessionStorage.setItem(DESIGN, JSON.stringify(design));
    sessionStorage.setItem(CSS, css);
  } catch {
    // Without storage the changes last until the next page
  }
  listeners.forEach((listener) => listener());
}

/** Shows the page as it was, for as long as it is on */
export function compare(on: boolean) {
  sheet.disabled = on;
  arrange(on ? {} : design.order);
}

// ─── Changing it ─────────────────────────────────────────────────────────────

const past: Design[] = [];
const future: Design[] = [];
export const canUndo = () => past.length > 0;
export const canRedo = () => future.length > 0;

// Dragging a slider sets many values, but it is one thing to undo
let pointerDown = false;
let last = { key: "", time: 0 };
document.addEventListener("pointerdown", () => ((pointerDown = true), (last = { key: "", time: 0 })), true);
document.addEventListener("pointerup", () => (pointerDown = false), true);
document.addEventListener("pointercancel", () => (pointerDown = false), true);

function commit(next: Design, key = "") {
  const same = key !== "" && key === last.key && (pointerDown || performance.now() - last.time < 800);
  if (!same) past.push(design);
  last = { key, time: performance.now() };
  future.length = 0;
  design = next;
  render();
}

export function change(part: Part, control: Control, value: number) {
  const key = `${part.id}.${control.id}`;
  commit({ ...design, values: { ...design.values, [key]: value } }, key);
}

/** Saves the order of a list after a drag. Back in the first order is the same as not moved */
export function reorder(list: string, names: string[], original: string[]) {
  const order = { ...design.order, [list]: names };
  if (names.join() === original.join()) delete order[list];
  if (JSON.stringify(order) !== JSON.stringify(design.order)) commit({ ...design, order });
}

/** Clears one part, or everything */
export const reset = (part?: Part) => commit(part ? without(part, design) : { values: {}, order: {} });

function step(from: Design[], to: Design[]) {
  const next = from.pop();
  if (!next) return;
  to.push(design);
  last = { key: "", time: 0 };
  design = next;
  render();
}
export const undo = () => step(past, future);
export const redo = () => step(future, past);

// ─── Reading the page ────────────────────────────────────────────────────────

/** The values of a part without the visitor's changes to it. The page never shows this state */
export function originals(part: Part): Record<string, number> {
  const still = document.createElement("style");
  still.textContent = "*, ::before, ::after { transition: none !important; }";
  document.head.append(still);
  sheet.textContent = toCss(without(part, design).values);

  const values = Object.fromEntries(
    part.controls.map((control) => {
      const target = document.querySelector(control.selector.replace(/:hover$/, ""));
      return [control.id, target ? control.read(getComputedStyle(target)) : control.min];
    }),
  );

  sheet.textContent = toCss(design.values);
  // Lets the page take on its look again before transitions are back
  void getComputedStyle(document.body).color;
  still.remove();
  return values;
}

export const elementOf = (part: Part) => document.querySelector<HTMLElement>(`[data-part="${part.id}"]`);
export const partsHere = () => parts.filter((part) => part === wholePage || elementOf(part));

// The accent depends on the background, so it follows the theme. Only the colours do: printing
// changes the theme too, and has its own order
new MutationObserver(paint).observe(root, { attributeFilter: ["class"] });
new MutationObserver(paint).observe(document.body, { attributeFilter: ["data-theme"] });
render();
