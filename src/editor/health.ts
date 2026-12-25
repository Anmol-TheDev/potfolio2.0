// Looks at the page after a change, and tells when something went wrong that is easy to miss.
// It only warns: a strange page can be exactly what someone wants.
import { rgba } from "./rgba";
import { withoutChanges } from "./design";
import { parts } from "./parts";
import { nameOf, textNodesOf } from "./pick";

const called = (part: HTMLElement) => parts.find(({ id }) => id === part.dataset.part)?.name ?? "";

const light = (colour: number[]) => {
  const [r, g, b] = colour.map((value) => ((value /= 255), value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const over = (top: number[], below: number[]) => below.map((value, i) => (i < 3 ? top[i] * top[3] + value * (1 - top[3]) : 1));

function behind(element: Element): number[] | undefined {
  const layers: number[][] = [];
  for (let at: Element | null = element; at; at = at.parentElement) {
    const { backgroundColor, backgroundImage } = getComputedStyle(at);
    if (backgroundImage !== "none") return;
    const colour = rgba(backgroundColor);
    if (colour[3]) layers.push(colour);
    if (colour[3] === 1) break;
  }
  return layers.reduceRight((below, layer) => over(layer, below), [255, 255, 255, 1]);
}

/** Text that is this close to its background can't be read by anyone */
const LOWEST = 1.6;

function faintTexts() {
  const faint = new Map<Element, string>();
  for (const part of document.querySelectorAll<HTMLElement>("[data-part]"))
    for (const element of part.querySelectorAll<HTMLElement>("*")) {
      if (element.closest(".grip, svg, [aria-hidden=true]") || !textNodesOf(element).length || !element.getClientRects().length) continue;
      const back = behind(element);
      if (!back) continue;
      const [a, b] = [light(over(rgba(getComputedStyle(element).color), back)), light(back)].sort((x, y) => y - x);
      if ((a + 0.05) / (b + 0.05) < LOWEST) faint.set(element, `${nameOf(element)} in ${called(part)}`);
    }
  return faint;
}

/** The things that are wrong, in words */
export function checkup(): string[] {
  const found: string[] = [];
  if (document.body.scrollWidth > innerWidth + 1) found.push("Something is wider than the screen, so the page scrolls sideways.");
  for (const part of document.querySelectorAll<HTMLElement>("[data-part]")) {
    const name = called(part);
    const { display, visibility } = getComputedStyle(part);
    // Hidden with the button is on purpose
    if (display !== "none" && !part.closest("[hidden]") && (visibility === "hidden" || part.offsetHeight < 6)) found.push(`${name} can't be seen any more.`);
  }
  const texts = faintTexts();
  // What is faint in the site's own themes isn't the visitor's doing
  if (texts.size) for (const element of withoutChanges(faintTexts).keys()) texts.delete(element);
  const faint = new Set(texts.values());
  if (faint.size) found.push(`Hard to read: ${[...faint].slice(0, 2).join(", ")}${faint.size > 2 ? ` and ${faint.size - 2} more` : ""}.`);
  return found;
}
