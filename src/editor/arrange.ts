// Dragging things to a new place, with dnd-kit. This is the only file that knows the library:
// a theme that is dropped on the page has no place to take, so pour.ts does that by itself.
// A list has data-list="part/name". Its items have a data-part or a data-item.
import {
  Accessibility,
  DragDropManager,
  KeyboardSensor,
  PointerActivationConstraints,
  PointerSensor,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/dom";
import { isSortable, Sortable } from "@dnd-kit/dom/sortable";
import { getDesign, reorder, subscribe } from "./design";
import { addressOf } from "./pick";
import { parts } from "./parts";

const { Delay, Distance } = PointerActivationConstraints;

const nameOf = (item: HTMLElement) =>
  item.dataset.item ?? parts.find(({ id }) => id === item.dataset.part)?.name ?? "";
const keyOf = (item: HTMLElement) => item.dataset.item ?? item.dataset.part!;
const itemsOf = (list: HTMLElement) =>
  [...list.children].filter(
    (item): item is HTMLElement =>
      item instanceof HTMLElement &&
      Boolean(item.dataset.item ?? item.dataset.part) &&
      !item.hasAttribute("data-dnd-placeholder"),
  );

const DOTS = `<svg viewBox="0 0 16 10" width="16" height="10" aria-hidden="true"><g fill="currentColor"><circle cx="2" cy="2" r="1.5"/><circle cx="8" cy="2" r="1.5"/><circle cx="14" cy="2" r="1.5"/><circle cx="2" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="14" cy="8" r="1.5"/></g></svg>`;

/** Large items get a tab with their name, cards a small grip, and chips are their own grip */
function addGrip(item: HTMLElement, kind: string) {
  if (kind === "chips") return item;
  const grip = document.createElement("button");
  grip.type = "button";
  grip.className = kind === "sections" ? "grip grip-tab" : "grip";
  grip.setAttribute("aria-label", `Move ${nameOf(item)}`);
  grip.innerHTML = DOTS;
  if (kind === "sections") grip.append(nameOf(item));
  item.append(grip);
  return grip;
}

// ─── Folding ─────────────────────────────────────────────────────────────────

/**
 * Sections can be taller than the window, and so are cards on a phone. While one is dragged they
 * all shrink to their titles, so every place to drop it is in view. The dragged one stays under
 * the pointer.
 */
function fold(list: HTMLElement, item: HTMLElement, pointer?: number) {
  const { top } = item.getBoundingClientRect();
  list.classList.add("folded");
  const now = item.getBoundingClientRect();
  const wanted = pointer === undefined ? top : Math.max(top, pointer - now.height / 2);
  list.style.top = `${wanted - now.top}px`;
}

const folds = ({ kind }: DOMStringMap) =>
  kind === "sections" || (kind === "cards" && matchMedia("(max-width: 767.98px)").matches);

function unfold(list: HTMLElement, item: HTMLElement) {
  if (!list.classList.contains("folded")) return;
  const { top } = item.getBoundingClientRect();
  list.classList.remove("folded");
  list.style.top = "";
  scrollBy({ top: item.getBoundingClientRect().top - top, behavior: "instant" });
}

/** The dropped item first flies to its place */
const landed = (item: HTMLElement) =>
  new Promise<void>((done) => {
    const started = performance.now();
    const look = () =>
      item.hasAttribute("data-dnd-dragging") && performance.now() - started < 1500
        ? requestAnimationFrame(look)
        : done();
    requestAnimationFrame(look);
  });

// ─── Start and stop ──────────────────────────────────────────────────────────

let dragging = false;

/** Makes the lists on this page sortable, and returns what undoes that */
export function startArranging() {
  const place = (sortable: Sortable) => `${sortable.index + 1} of ${groups.get(String(sortable.group))!.length}`;

  const manager = new DragDropManager({
    plugins: (defaults) => [
      ...defaults.filter((plugin) => plugin !== Accessibility),
      Accessibility.configure({
        screenReaderInstructions: {
          draggable: "Press space to pick this up, the arrow keys to move it, space to drop it, or escape to put it back.",
        },
        announcements: {
          dragstart: ({ operation: { source } }: DragStartEvent) =>
            isSortable(source) ? `Picked up ${nameOf(source.element as HTMLElement)}, ${place(source.sortable)}.` : undefined,
          dragover: ({ operation: { source } }: DragOverEvent) =>
            isSortable(source) ? `${nameOf(source.element as HTMLElement)} is now ${place(source.sortable)}.` : undefined,
          dragend: ({ operation: { source }, canceled }: DragEndEvent) =>
            !isSortable(source)
              ? undefined
              : canceled
                ? `${nameOf(source.element as HTMLElement)} is back where it was.`
                : `Dropped ${nameOf(source.element as HTMLElement)}, ${place(source.sortable)}.`,
        },
      }),
    ],
    sensors: [
      PointerSensor.configure({
        // A card can be dragged anywhere, a section only by its tab
        activatorElements: (source) => [
          source.element?.closest<HTMLElement>("[data-list]")?.dataset.kind === "sections" ? source.handle : source.element,
        ],
        // On touch screens a short press picks up a card, so the page can still be scrolled
        activationConstraints: ({ pointerType, target }) =>
          pointerType === "touch" && !(target as Element).closest(".grip")
            ? [new Delay({ value: 220, tolerance: 6 })]
            : [new Distance({ value: 5 })],
        // Links don't open while editing, so they can be dragged by too
        preventActivation: () => false,
      }),
      KeyboardSensor,
    ],
  });

  const groups = new Map<string, Sortable[]>();
  const added: HTMLElement[] = [];

  for (const list of document.querySelectorAll<HTMLElement>("[data-list]")) {
    const group = list.dataset.list!;
    const kind = list.dataset.kind!;
    // Moving an element would play the animation of its arrival again
    list.classList.add("arranged");
    groups.set(
      group,
      itemsOf(list).map((element, index) => {
        const handle = addGrip(element, kind);
        added.push(handle);
        return new Sortable({ id: `${group}:${keyOf(element)}`, group, type: group, accept: group, index, element, handle }, manager);
      }),
    );
  }

  const listOf = (item: Element) => item.closest<HTMLElement>("[data-list]")!;

  manager.monitor.addEventListener("beforedragstart", ({ operation: { source, position, activatorEvent } }) => {
    dragging = true;
    document.body.classList.add("dragging");
    const item = source?.element as HTMLElement;
    const list = listOf(item);
    if (folds(list.dataset)) fold(list, item, activatorEvent instanceof KeyboardEvent ? undefined : position.initial.y);
  });

  manager.monitor.addEventListener("dragend", async ({ operation: { source }, canceled }) => {
    const item = source?.element as HTMLElement;
    const list = listOf(item);
    await landed(item);
    unfold(list, item);
    dragging = false;
    document.body.classList.remove("dragging");
    if (!canceled) reorder(list.dataset.list!, itemsOf(list).map(keyOf), list.original!, addressOf(item));
  });

  // Undo and reset move things as well
  const unsubscribe = subscribe(() => {
    if (dragging) return;
    for (const list of document.querySelectorAll<HTMLElement>("[data-list]")) {
      const now = itemsOf(list);
      groups.get(list.dataset.list!)?.forEach((sortable) => {
        const index = now.indexOf(sortable.element as HTMLElement);
        if (sortable.index !== index) sortable.index = index;
      });
    }
  });

  return () => {
    unsubscribe();
    groups.forEach((sortables) => sortables.forEach((sortable) => sortable.destroy()));
    manager.destroy();
    for (const element of added) {
      if (element.classList.contains("grip")) element.remove();
      // The library leaves these behind
      else
        for (const { name } of [...element.attributes])
          if (name === "role" || name === "tabindex" || name.startsWith("aria-")) element.removeAttribute(name);
    }
    window.applyDesign(getDesign());
  };
}
