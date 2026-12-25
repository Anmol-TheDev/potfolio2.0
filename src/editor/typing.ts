// Typing on the page. The text turns into a small field in its own place, and back.
import { getDesign, setText } from "./design";
import { addressOf, pickable, textNodesOf } from "./pick";

const LONGEST = 1000;
const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

/** Components redraw their own text, so theirs can't be typed over. Text that is only passed
 *  through a component, such as a note, can */
export const canType = (element?: HTMLElement) =>
  Boolean(element && element.closest("astro-island, astro-slot")?.localName !== "astro-island" && (element.matches("[data-text]") || textNodesOf(element).length));

let finish: ((keep: boolean) => void) | undefined;
export const isTyping = () => Boolean(finish);
export const stopTyping = (keep: boolean) => finish?.(keep);

export function startTyping(element: HTMLElement, at?: { x: number; y: number }) {
  stopTyping(true);
  if (!canType(element)) return;
  const whole = element.matches("[data-text]");
  const nodes = textNodesOf(element);
  // Safari only knows the older one
  const under =
    at && (document.caretPositionFromPoint?.(at.x, at.y)?.offsetNode ?? document.caretRangeFromPoint?.(at.x, at.y)?.startContainer);
  const index = whole ? -1 : Math.max(0, nodes.indexOf(under as Text));
  const node = nodes[index];
  const before = tidy(whole ? element.textContent! : node.data);
  const children = [...element.childNodes];

  const field = document.createElement("span");
  field.contentEditable = "plaintext-only";
  field.dataset.typing = "";
  field.setAttribute("role", "textbox");
  field.setAttribute("aria-label", "Text");
  field.textContent = before;
  if (whole) element.replaceChildren(field);
  else node.replaceWith(field);
  field.focus({ preventScroll: true });
  getSelection()?.selectAllChildren(field);

  // Not a drag, and not a shortcut of the page
  for (const name of ["pointerdown", "keydown", "keyup", "keypress"]) field.addEventListener(name, (event) => event.stopPropagation());
  field.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== "Escape") return;
    event.preventDefault();
    finish?.(event.key === "Enter");
  });
  field.addEventListener("blur", () => finish?.(true));

  finish = (keep) => {
    finish = undefined;
    const after = tidy(field.textContent ?? "").slice(0, LONGEST);
    // Back to the page as it was. The design puts the new text in
    if (whole) element.replaceChildren(...children);
    else field.replaceWith(node);
    if (keep && after && after !== before) setText(`${addressOf(element)}|${index}`, originalText(element, index), after);
  };
}

function originalText(element: HTMLElement, index: number) {
  const known = getDesign().texts[`${addressOf(element)}|${index}`];
  return known?.from ?? tidy(index < 0 ? element.textContent! : textNodesOf(element)[index].data);
}

/** The element whose text a double click means */
export const typeableAt = (target: Element) => {
  const element = pickable(target);
  return element && canType(element) ? element : undefined;
};
