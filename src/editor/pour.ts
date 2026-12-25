// Dragging a theme from the editor onto the page, like paint. It lands on the part under the
// pointer, or on the whole page when there is none.
import type { Theme } from "@/lib/themes";
import type { Point } from "@/lib/flood";
import { elementOf } from "./design";
import { parts, wholePage, type Part } from "./parts";

/** A shorter movement is a click with an unsteady hand */
const FAR = 10;
/** The page scrolls when the paint is this close to the top or the bottom */
const EDGE = 70;
/** Room for the label next to the paint */
const LABEL = 230;

function partAt({ x, y }: Point): Part {
  const id = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-part]")?.dataset.part;
  return parts.find((part) => part.id === id) ?? wholePage;
}

/** Starts when a pot is pressed. Calls `drop` when the theme is let go over the page */
export function startPouring(down: PointerEvent, pot: HTMLElement, theme: Theme, drop: (part: Part, at: Point) => void) {
  if (down.button !== 0) return;
  let at: Point = { x: down.clientX, y: down.clientY };
  let target: Part | undefined;
  let paint: HTMLElement | undefined;
  let frame = 0;
  const listening = new AbortController();
  const { signal } = listening;
  pot.setPointerCapture(down.pointerId);

  const aim = () => {
    const next = partAt(at);
    paint!.style.translate = `${at.x}px ${at.y}px`;
    paint!.classList.toggle("paint-flipped", at.x > innerWidth - LABEL);
    // On phones the label is above the finger, and moves aside at the edges
    const aside = Math.max(LABEL / 2 - at.x, 0) + Math.min(innerWidth - LABEL / 2 - at.x, 0);
    paint!.style.setProperty("--aside", `${aside}px`);
    if (next === target) return;
    if (target) elementOf(target)?.classList.remove("aimed");
    target = next;
    elementOf(target)?.classList.add("aimed");
    paint!.lastElementChild!.textContent = target === wholePage ? `${theme.name} everywhere` : `${theme.name} on ${target.name}`;
  };

  const pickUp = () => {
    paint = document.createElement("div");
    paint.className = "paint";
    paint.dataset.theme = theme.value;
    paint.setAttribute("aria-hidden", "true");
    paint.innerHTML = "<i></i><b></b>";
    // The editor hides, and lets the pointer through
    document.body.classList.add("dragging");
    document.body.append(paint);
    const scroll = () => {
      const push = at.y < EDGE ? at.y - EDGE : Math.max(0, at.y - innerHeight + EDGE);
      if (push) {
        scrollBy({ top: push / 5, behavior: "instant" });
        aim();
      }
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
  };

  const stop = (event: Event) => {
    listening.abort();
    if (!paint) return;
    cancelAnimationFrame(frame);
    paint.remove();
    if (target) elementOf(target)?.classList.remove("aimed");
    document.body.classList.remove("dragging");
    // Letting go of the pot counts as a click on it, which would use the theme a second time
    const swallow = (click: Event) => click.stopPropagation();
    pot.addEventListener("click", swallow, { capture: true, once: true });
    const letGo = () => setTimeout(() => pot.removeEventListener("click", swallow, true));
    // After Escape the button is still down
    if (event.type === "keydown") addEventListener("pointerup", letGo, { once: true });
    else letGo();
  };

  pot.addEventListener("pointermove", ({ clientX: x, clientY: y }) => {
    at = { x, y };
    if (!paint && Math.hypot(x - down.clientX, y - down.clientY) > FAR) pickUp();
    if (paint) aim();
  }, { signal });
  pot.addEventListener("pointerup", (event) => {
    stop(event);
    if (target) drop(target, at);
  }, { signal });
  pot.addEventListener("pointercancel", stop, { signal });
  document.addEventListener("scroll", () => paint && aim(), { signal });
  document.addEventListener("keydown", (event) => event.key === "Escape" && paint && stop(event), { signal, capture: true });
}
