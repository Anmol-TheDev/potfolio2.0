// What the visitor changed, and how it gets on the page. A design is only numbers and names,
// such as { values: { "projects.corners": 24 }, order: { "projects/cards": ["DealAmaze", …] } },
// so it is easy to store, to undo, and later to share in a link.
import { currentTheme, setTheme, themes as allThemes } from "@/lib/themes";
import { compile } from "./css";
import { parts, wholePage, type Control, type Part } from "./parts";
import { find } from "./pick";

export interface Design {
  values: Record<string, number>;
  /** For every list that was rearranged: its items from first to last */
  order: Record<string, string[]>;
  /** For every part with a theme of its own: which one. The page's theme is not in here, because
   *  it can also be picked without the editor */
  themes: Record<string, string>;
  /** CSS properties of single elements, by their address (see pick.ts) */
  styles: Record<string, Record<string, string>>;
  /** Text that was typed over, by "address|which text in it". It is only used while the page
   *  still says `from`, so an old edit never covers something new */
  texts: Record<string, { from: string; to: string }>;
  /** CSS written by hand, by the address it is for. The whole page is "main" */
  css: Record<string, string>;
}

/**
 * Where it is kept, together with its CSS. Layout.astro puts both back before the first paint of
 * the next visit. A visit can be months later, on a site that changed in the meantime: names that
 * are gone are dropped, and a design with another version is ignored. So raise the version when
 * an old design would be read wrong.
 */
const DESIGN = "design";
const VERSION = 1;

const nothing: Design = { values: {}, order: {}, themes: {}, styles: {}, texts: {}, css: {} };

const root = document.documentElement;
const sheet = document.querySelector<HTMLStyleElement>("#design") ?? document.createElement("style");
sheet.id = "design";
// The printed page is the resume, so it stays as it is
sheet.media = "screen";
document.head.append(sheet);

const controls = new Map<string, Control>(
  parts.flatMap((part) => part.controls.map((control) => [`${part.id}.${control.id}`, control] as const)),
);

const isAddress = (address: string) =>
  address === "main" || (address.startsWith("[data-part=") && !/[{}]/.test(address) && CSS.supports(`selector(${address})`));
const only = <T>(record: Record<string, T>, keep: (key: string) => boolean): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([key]) => keep(key)));

function stored(): Design {
  try {
    const saved = JSON.parse(localStorage.getItem(DESIGN) ?? "{}");
    if (saved.version !== VERSION) return nothing;
    const { values = {}, order = {}, themes = {}, styles = {}, texts = {}, css = {} }: Partial<Design> = saved;
    return {
      values: Object.fromEntries(
        Object.entries(values).filter(([key, value]) => controls.has(key) && Number.isFinite(value)),
      ),
      order: Object.fromEntries(Object.entries(order).filter(([, names]) => Array.isArray(names))),
      themes: Object.fromEntries(
        Object.entries(themes).filter(([, theme]) => allThemes.some(({ value }) => value === theme)),
      ),
      styles: Object.fromEntries(
        Object.entries(styles)
          .filter(([address]) => isAddress(address))
          .map(([address, style]) => [address, only(style, (name) => CSS.supports(name, style[name]))]),
      ),
      texts: Object.fromEntries(
        Object.entries(texts).filter(([, text]) => typeof text?.from === "string" && typeof text.to === "string"),
      ),
      css: Object.fromEntries(
        Object.entries(css).filter(([address, source]) => isAddress(address) && typeof source === "string"),
      ),
    };
  } catch {
    return nothing;
  }
}

let design = stored();
const listeners = new Set<() => void>();

export const getDesign = () => design;
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const keysOf = (from: Design) => Object.values(from).flatMap(Object.keys);
export const isEdited = (from: Design) => keysOf(from).length > 0;

/** "projects", "projects.corners" and "projects/cards" all belong to projects */
const belongsTo = (part: Part, key: string) =>
  key.split(/[./]/)[0] === part.id ||
  key.startsWith(`[data-part="${part.id}"]`) ||
  (part === wholePage && key === "main");
const without = (part: Part, from: Design): Design => ({
  values: only(from.values, (key) => !belongsTo(part, key)),
  order: only(from.order, (key) => !belongsTo(part, key)),
  themes: only(from.themes, (key) => !belongsTo(part, key)),
  styles: only(from.styles, (key) => !belongsTo(part, key)),
  texts: only(from.texts, (key) => !belongsTo(part, key)),
  css: only(from.css, (key) => !belongsTo(part, key)),
});

export const isPartEdited = (part: Part) => keysOf(design).some((key) => belongsTo(part, key));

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

const HIDDEN = "none";
export const isHidden = (address: string) => design.styles[address]?.display === HIDDEN;

const lines = (style: Record<string, string>, end = "") =>
  Object.entries(style).map(([name, value]) => `  ${name}: ${value}${end};\n`).join("");

/**
 * The CSS of single elements, and what was written by hand. In a layer, !important wins from
 * every class on the site, and the first layer wins from the next: written CSS, then one
 * element, then everything alike.
 */
function elementCss({ styles, css }: Design) {
  const layers: Record<"written" | "one" | "alike", string[]> = { written: [], one: [], alike: [] };
  for (const [address, source] of Object.entries(css)) layers.written.push(compile(address, source).css);
  for (const [address, { display, ...style }] of Object.entries(styles)) {
    const layer = layers[isAlike(address) ? "alike" : "one"];
    if (Object.keys(style).length) layer.push(`${address} {\n${lines(style, " !important")}}`);
    // In the editor hidden things stay as a shadow, so they can be brought back
    if (display === HIDDEN) layer.push(`html:not(.editing) ${address} { display: none !important; }`, `.editing ${address} { opacity: 0.22 !important; }`);
    else if (display) layer.push(`${address} { display: ${display} !important; }`);
  }
  const filled = Object.entries(layers).filter(([, rules]) => rules.join(""));
  if (!filled.length) return "";
  return `@layer visitor-written, visitor-one, visitor-alike;\n${filled.map(([name, rules]) => `@layer visitor-${name} {\n${rules.join("\n")}\n}`).join("\n")}`;
}
/** Addresses of one element count positions or end in a name. Those of all alike don't */
const isAlike = (address: string) => !/:nth-of-type\(\d+\)$|"\]$/.test(address);
const everything = (from: Design) => [toCss(from.values), elementCss(from)].filter(Boolean).join("\n\n");

/** The CSS of the sliders and the element controls, to read and to copy */
export const partCss = (part: Part) =>
  [
    toCss(only(design.values, (key) => belongsTo(part, key))),
    ...Object.entries(only(design.styles, (key) => belongsTo(part, key))).map(([address, style]) => `${address} {\n${lines(style)}}`),
  ]
    .filter(Boolean)
    .join("\n\n");

// ─── Showing it ──────────────────────────────────────────────────────────────

/** Gives the parts their themes and puts the lists in order. What moves, slides to its new place */
function apply(next: Design) {
  const items = [...document.querySelectorAll<HTMLElement>("[data-list] > *")];
  const before = items.map((item) => item.getBoundingClientRect());
  if (!window.applyDesign(next) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
  const css = everything(design);
  if (sheet.textContent !== css) sheet.textContent = css;
  return css;
}

let saved = true;
/** False when the browser doesn't let the page store anything */
export const isSaved = () => saved;

function save(css: string) {
  try {
    if (isEdited(design)) localStorage.setItem(DESIGN, JSON.stringify({ version: VERSION, ...design, sheet: css }));
    else localStorage.removeItem(DESIGN);
    saved = true;
  } catch {
    saved = false;
  }
}

function render(store = true) {
  apply(design);
  const css = paint();
  if (store) save(css);
  window.savedDesign = design;
  root.classList.toggle("edited", isEdited(design));
  root.classList.remove("cleared");
  listeners.forEach((listener) => listener());
}

/** Shows the page as it was, for as long as it is on */
export function compare(on: boolean) {
  sheet.disabled = on;
  apply(on ? nothing : design);
}

// ─── Changing it ─────────────────────────────────────────────────────────────

/** The page's theme is only there when the step changed it */
interface Moment {
  design: Design;
  theme?: string;
}
const past: Moment[] = [];
const future: Moment[] = [];
const now = (withTheme: boolean): Moment => ({ design, theme: withTheme ? currentTheme() : undefined });
export const canUndo = () => past.length > 0;
export const canRedo = () => future.length > 0;

// Dragging a slider sets many values, but it is one thing to undo
let pointerDown = false;
let last = { key: "", time: 0 };
document.addEventListener("pointerdown", () => ((pointerDown = true), (last = { key: "", time: 0 })), true);
document.addEventListener("pointerup", () => (pointerDown = false), true);
document.addEventListener("pointercancel", () => (pointerDown = false), true);

function commit(next: Design, { key = "", theme }: { key?: string; theme?: string } = {}) {
  const same = key !== "" && key === last.key && (pointerDown || performance.now() - last.time < 800);
  if (!same) past.push(now(theme !== undefined));
  last = { key, time: performance.now() };
  future.length = 0;
  if (theme) setTheme(theme);
  design = next;
  render();
}

export function change(part: Part, control: Control, value: number) {
  const key = `${part.id}.${control.id}`;
  commit({ ...design, values: { ...design.values, [key]: value } }, { key });
}

/** Gives a part a theme of its own, or takes it off again. The whole page always has one */
export function pour(part: Part, theme?: string) {
  if (part === wholePage) return theme && commit(design, { theme });
  const themes = { ...design.themes };
  if (theme) themes[part.id] = theme;
  else delete themes[part.id];
  commit({ ...design, themes });
}

/** Takes over a new look, such as one from surprise.ts. What someone wrote or hid stays */
export const replace = (look: Pick<Design, "values" | "themes">, theme: string) =>
  commit(
    {
      ...design,
      ...look,
      styles: Object.fromEntries(
        Object.entries(design.styles).filter(([, { display }]) => display === HIDDEN).map(([address]) => [address, { display: HIDDEN }]),
      ),
    },
    { theme },
  );

/** Sets CSS properties of an element. Undefined takes one off again */
export function setStyle(address: string, change: Record<string, string | undefined>, key = "") {
  const style = { ...design.styles[address] };
  for (const [name, value] of Object.entries(change))
    if (value === undefined) delete style[name];
    else style[name] = value;
  const styles = { ...design.styles, [address]: style };
  if (!Object.keys(style).length) delete styles[address];
  commit({ ...design, styles }, { key: key && `${address} ${key}` });
}

export function setText(key: string, from: string, to: string) {
  const texts = { ...design.texts, [key]: { from, to } };
  if (from === to) delete texts[key];
  commit({ ...design, texts });
}

export function setCss(address: string, source: string) {
  const css = { ...design.css, [address]: source };
  if (!source.trim()) delete css[address];
  commit({ ...design, css }, { key: `css ${address}` });
}

/** Everything that was done to these addresses and what is inside them */
const touches = (addresses: string[], key: string) => addresses.some((address) => key === address || key.startsWith(`${address}|`) || key.startsWith(`${address} `));
export const isTouched = (addresses: string[]) =>
  [design.styles, design.texts, design.css].flatMap(Object.keys).some((key) => touches(addresses, key));
export function clearElement(addresses: string[]) {
  const keep = (key: string) => !touches(addresses, key);
  commit({ ...design, styles: only(design.styles, keep), texts: only(design.texts, keep), css: only(design.css, keep) });
}

/** Saves the order of a list after a drag. Back in the first order is the same as not moved */
export function reorder(list: string, names: string[], original: string[]) {
  const order = { ...design.order, [list]: names };
  if (names.join() === original.join()) delete order[list];
  if (JSON.stringify(order) !== JSON.stringify(design.order)) commit({ ...design, order });
}

/** Clears one part, or everything */
export const reset = (part?: Part) => commit(part ? without(part, design) : nothing);

function step(from: Moment[], to: Moment[]) {
  const next = from.pop();
  if (!next) return;
  to.push(now(next.theme !== undefined));
  last = { key: "", time: 0 };
  if (next.theme) setTheme(next.theme);
  design = next.design;
  render();
}
export const undo = () => step(past, future);
export const redo = () => step(future, past);

// ─── Reading the page ────────────────────────────────────────────────────────

/** The values of a part without the visitor's changes to it. The page never shows this state */
export function originals(part: Part): Record<string, number> {
  return look(without(part, design), () =>
    Object.fromEntries(
      part.controls.map((control) => {
        const target = document.querySelector(control.selector.replace(/:hover$/, ""));
        return [control.id, target ? control.read(getComputedStyle(target)) : control.min];
      }),
    ),
  );
}

/** The CSS properties of an element without what was done to it */
export function originalStyle(address: string, addresses: string[], names: string[]): Record<string, string> {
  const styles = only(design.styles, (key) => !addresses.includes(key));
  return look({ ...design, styles }, () => {
    const element = find(address);
    const style = element && getComputedStyle(element);
    return Object.fromEntries(names.map((name) => [name, style?.getPropertyValue(name) ?? ""]));
  });
}

/** Reads something from the page without the visitor's CSS */
export const withoutChanges = <T>(read: () => T) => look(nothing, read);

/** Reads something from the page as if it had another design */
function look<T>(other: Design, read: () => T): T {
  const still = document.createElement("style");
  still.textContent = "*, ::before, ::after { transition: none !important; }";
  document.head.append(still);
  sheet.textContent = everything(other);

  const values = read();

  sheet.textContent = everything(design);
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
// Another tab changed it. Both write the whole design, so this one has to know. It doesn't save
// it again, or the two tabs could go on answering each other
addEventListener("storage", ({ key }) => {
  if (key !== DESIGN) return;
  past.push(now(false));
  design = stored();
  render(false);
});
render();
