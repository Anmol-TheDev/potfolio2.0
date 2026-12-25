// Finding things on the page, and finding them again on the next visit. Every element inside a
// part has an address, which is a CSS selector. It starts at the part, or at the card or skill
// with its name, so an address still fits after things were moved.
const quote = (text: string) => `"${text.replace(/["\\]/g, "\\$&")}"`;

/** Classes that come and go while the page runs */
const TEMPORARY = /^(picked|holdable|alike|hovered|aimed|revealed|revealing|in-focus|arranged|folded|has-dots|astro-.*)$/;

/** What can be picked: a whole icon and not a line of it, a paragraph and not one word of it */
export function pickable(from: Element | null): HTMLElement | undefined {
  let element = from?.closest("svg")?.parentElement?.closest("svg") ?? from?.closest("svg") ?? from;
  element = element?.closest("[data-text]") ?? element;
  // The dots of the portrait are drawn on the card, so the picture can't go without it
  element = element?.closest(".has-dots figure")?.closest("[data-part]") ?? element;
  while (element?.matches("astro-island, astro-slot, .grip, .grip *")) element = element.parentElement;
  return element?.closest("[data-part]") ? (element as HTMLElement) : undefined;
}

/** What someone means who points at something: the card, the button or the title */
export function thingAt(target: Element): HTMLElement | undefined {
  const inner = pickable(target);
  if (!inner) return;
  const part = partOf(inner);
  for (const kind of ["[data-item]", "a, button", "h1, h2, h3, h4, h5, h6, p, li, pre, figure, .role-swap", "svg, img, canvas"]) {
    const thing = inner.closest<HTMLElement>(kind);
    if (thing && part.contains(thing)) return thing;
  }
  return part;
}

/** What a click picks: first the thing, then what is under the pointer inside it */
export function aimAt(target: Element, picked?: Element): HTMLElement | undefined {
  const thing = thingAt(target);
  if (!thing || !picked || !thing.contains(picked)) return thing;
  // Next to the things in a part there is only the part
  return thing.hasAttribute("data-part") && thing !== picked ? thing : pickable(target);
}

export const partOf = (element: Element) => element.closest<HTMLElement>("[data-part]")!;
const partSelector = (element: Element) => `[data-part=${quote(partOf(element).dataset.part!)}]`;

/** The address of one element */
export function addressOf(element: Element): string {
  const part = partOf(element);
  const steps: string[] = [];
  for (let at: Element = element; at !== part; at = at.parentElement!) {
    const item = (at as HTMLElement).dataset.item;
    if (item) return [`${partSelector(element)} [data-item=${quote(item)}]`, ...steps].join(" > ");
    const tag = at.localName;
    const same = [...at.parentElement!.children].filter(({ localName }) => localName === tag);
    steps.unshift(`${tag}:nth-of-type(${same.indexOf(at) + 1})`);
  }
  return [partSelector(element), ...steps].join(" > ");
}

/** The address of everything in the part that is made the same way */
export function alikeAddressOf(element: Element): string {
  const part = partOf(element);
  if (element === part) return partSelector(element);
  const kind = (at: Element) => at.localName + [...at.classList].filter((name) => !TEMPORARY.test(name)).map((name) => `.${CSS.escape(name)}`).join("");
  const parent = element.parentElement!;
  // Without classes the tag alone says too little
  const own = kind(element);
  return own.includes(".") || parent === part
    ? `${partSelector(element)} ${own}`
    : `${partSelector(element)} ${kind(parent)} > ${own}`;
}

export function find(address: string): HTMLElement | undefined {
  try {
    return document.querySelector<HTMLElement>(address) ?? undefined;
  } catch {
    return undefined;
  }
}

const names: Record<string, string> = {
  a: "Link", article: "Card", button: "Button", canvas: "Drawing", dd: "Group", dl: "List", dt: "Label", figure: "Frame", img: "Picture",
  input: "Field", kbd: "Key", li: "List item", ol: "List", p: "Text", pre: "Code", svg: "Icon", ul: "List",
};

export const textNodesOf = (element: Element) =>
  [...element.childNodes].filter((node): node is Text => node instanceof Text && Boolean(node.data.trim()));

export function nameOf(element: HTMLElement): string {
  if (element.dataset.item) return element.dataset.item;
  if (/^h\d$/.test(element.localName)) return "Heading";
  return names[element.localName] ?? (textNodesOf(element).length ? "Text" : "Box");
}

/** The way from the part to the element, without boxes that only hold something together */
export function trail(element: HTMLElement): HTMLElement[] {
  const steps: HTMLElement[] = [];
  const part = partOf(element);
  for (let at = element; at !== part; at = at.parentElement!)
    if (at === element || (nameOf(at) !== "Box" && !at.matches("astro-island, astro-slot"))) steps.unshift(at);
  return steps;
}

const visible = (element: Element) => pickable(element) === element && element.getClientRects().length > 0;
/** For the keyboard: one step up, into, or to the next one */
export function stepFrom(element: HTMLElement, way: "out" | "in" | "next"): HTMLElement | undefined {
  if (way === "out") return element.hasAttribute("data-part") ? undefined : pickable(element.parentElement);
  if (way === "in") return ([...element.querySelectorAll("*")] as HTMLElement[]).find(visible);
  if (element.hasAttribute("data-part")) return undefined;
  const all = ([...element.parentElement!.children] as HTMLElement[]).filter(visible);
  return all.length > 1 ? all[(all.indexOf(element) + 1) % all.length] : undefined;
}
