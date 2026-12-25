// Where things are that were moved, resized or turned by hand. They look as free as on a canvas, but the place they
// came from stays reserved, so nothing else on the page moves.
import { rgba } from "./rgba";

/** A distance to the right is a share of the page's width, one down is in rem. So a place still
 *  fits when the window or "Size of everything" changes. The angle is in degrees */
export interface Spot {
  x: number;
  y: number;
  width?: number;
  scale?: number;
  turn?: number;
}
/** The CSS properties that go with it */
export const lying = ({ scale, turn }: Spot): Record<string, string> => ({
  ...(scale !== undefined && { scale: String(short(scale)) }),
  ...(turn !== undefined && { rotate: `${short(turn)}deg` }),
});
/** A phone and a wide screen each have their own, so one can't spoil the other */
export type Layout = "wide" | "phone";

export interface Place extends Partial<Record<Layout, Spot>> {
  /** Which moved thing is in front */
  z: number;
  /** What the element needs to be able to move, and to be readable on top of something else */
  base: Record<string, string>;
  /** Moved out of the left column. That one follows the scrolling, and would take it along */
  outside?: boolean;
}

/** The page is never wider than this, see <main> in Columns.astro */
const PAGE = "min(100vw, 80rem)";
const media: Record<Layout, string> = { wide: "(min-width: 768px)", phone: "(max-width: 767.98px)" };

export const isPhone = () => matchMedia(media.phone).matches;
export const layoutNow = (): Layout => (isPhone() ? "phone" : "wide");
/** How many pixels a distance of 1 is */
export function units() {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return { x: Math.min(innerWidth, 80 * rem), y: rem };
}

const lines = (style: Record<string, string | number>) =>
  Object.entries(style).map(([name, value]) => `  ${name}: ${value} !important;\n`).join("");
const short = (value: number) => Number(value.toFixed(5));

/** Moved things are in front of everything the page itself puts in layers */
const ABOVE = 100;
/** Nothing around it may cut it off, or keep it behind the next section */
const open = (z: number) => ({ overflow: "visible", animation: "none", "z-index": ABOVE + z });
/** While sections are being sorted they are folded, and everything is back in its section */
const FREE = "body:not(.sorting)";
const CLOSED = '[data-expanded="false"] *';

/** The places, and what the elements need for them. That is less important than any other change */
export function placeCss(places: Record<string, Place>) {
  const rules: Record<Layout, string[]> = { wide: [], phone: [] };
  const bases: typeof rules = { wide: [], phone: [] };
  // What is in front comes last, so what is around several things gets the highest z-index
  for (const [address, { z, base, outside, ...spots }] of Object.entries(places).sort(([, a], [, b]) => a.z - b.z))
    for (const layout of ["wide", "phone"] as const) {
      const spot = spots[layout];
      if (!spot) continue;
      const self = `${FREE} ${address}:not([data-dnd-dragging])`;
      const outer = `:has(:where(${address}))`;
      const width = spot.width && { width: `calc(${PAGE} * ${short(spot.width)})`, "max-width": "none", "flex-shrink": 0 };
      bases[layout].push(`${self} {\n${lines(base)}}`);
      rules[layout].push(
        `${self} {\n${lines({ "z-index": ABOVE + z, translate: `calc(${PAGE} * ${short(spot.x)}) ${short(spot.y)}rem`, ...width, ...lying(spot) })}}`,
        // A closed list stays closed
        `${FREE} main ${outer}:not(${CLOSED}) {\n${lines(open(z))}}`,
        `main [data-part]${outer} {\n${lines({ position: "relative" })}}`,
      );
      if (outside && layout === "wide") rules.wide.push(`.side-column${outer} {\n${lines({ position: "relative", top: 0 })}}`);
    }
  return [rules, bases].map((all) =>
    (["wide", "phone"] as const)
      .filter((layout) => all[layout].length)
      .map((layout) => `@media ${media[layout]} {\n${all[layout].join("\n")}\n}`)
      .join("\n"),
  );
}

/**
 * What placeCss() says, on the elements themselves and without the place. New CSS makes the browser
 * look at the whole page again, and a movement can't wait for that.
 */
export function around(element: HTMLElement, { z, base }: Pick<Place, "z" | "base">): [HTMLElement, Record<string, string | number>][] {
  const all: ReturnType<typeof around> = [[element, { ...base, transition: "none", "z-index": ABOVE + z }]];
  for (let at = element.parentElement; at && !at.matches("main"); at = at.parentElement)
    all.push([at, { ...(!at.matches(CLOSED) && open(z)), ...(at.matches("[data-part]") && { position: "relative" }) }]);
  return all;
}

/** Everything baseOf() can ask for */
const BASE = ["position", "display", "background-color", "box-shadow"];
export const isBase = (name: string, value: string) => BASE.includes(name) && CSS.supports(name, value);
const FILL = "rgb(var(--color-fill))";
/** The colours of the themes that see-through backgrounds are made of */
const TINTS = ["--color-button-muted", "--color-button-accent", "--color-fill", "--foreground"];

/** What an element still needs to be moved */
export function baseOf(element: HTMLElement): Record<string, string> {
  const style = getComputedStyle(element);
  const { position, display, backgroundColor } = style;
  const base: Record<string, string> = {};
  if (position === "static") base.position = "relative";
  if (display === "inline") base.display = "inline-block";
  const solid = rgba(backgroundColor)[3];
  // Cards are half transparent. On top of another card nobody could read them, so they get the
  // same colour without anything behind it. It stays a colour of the theme
  if (solid > 0 && solid < 1) {
    const numbers = backgroundColor.match(/[\d.]+/g)!.slice(0, 3).join();
    const tint = TINTS.find((name) => style.getPropertyValue(name).replace(/\s/g, "") === numbers);
    const colour = tint ? `rgb(var(${tint}))` : `rgb(${rgba(backgroundColor).slice(0, 3).join()})`;
    base["background-color"] = `color-mix(in srgb, ${colour} ${Math.round(solid * 100)}%, ${FILL})`;
  }
  // Sections have no background at all, so they get one, as far as their outline goes
  if (!solid && element.matches("section, .note")) {
    base["background-color"] = FILL;
    base["box-shadow"] = `0 0 0 12px ${FILL}`;
  }
  return base;
}

const isSpot = (spot?: Spot) =>
  !spot || (Number.isFinite(spot.x) && Number.isFinite(spot.y) && [spot.width, spot.scale, spot.turn].every((value) => value === undefined || Number.isFinite(value)));
/** Checks a place that was stored */
export const isPlace = (place: Place) =>
  Number.isFinite(place?.z) && Boolean(place.wide ?? place.phone) && isSpot(place.wide) && isSpot(place.phone);
