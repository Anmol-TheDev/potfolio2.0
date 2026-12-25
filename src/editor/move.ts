// Moving, resizing and turning things on the page. The element glides after the pointer, and is
// saved as one step when it has come to rest. Everything that takes long happens before it moves
// or after, so there is only one style of one element to change for every frame.
import type { Point } from "@/lib/flood";
import { endPreview, getDesign, inFront, originalStyle, preview, putAt } from "./design";
import { bearing, boxOf, pointOn, spin } from "./geometry";
import { addressOf, aimAt, thingAt } from "./pick";
import { around, baseOf, layoutNow, lying, units, type Place, type Spot } from "./place";

/** A shorter movement is a click with an unsteady hand */
const FAR = 5;
/** The page scrolls when the pointer is this close to the top or the bottom */
const EDGE = 60;
/** Things pull each other into line from this many pixels, */
const NEAR = 6;
/** hold on until the pointer is this far away, */
const LET_GO = 12;
/** and leave alone what is this far behind the pointer, because it is only passing by */
const FAST = 24;
/** How softly it follows the pointer: after this many milliseconds a third of the way is left */
const SOFT = 45;
/** This close to where it came from is back home. The arrow keys can go by a single pixel */
const HOME = 1.5;
const NUDGED = 0.5;

const root = document.documentElement;
const round = (value: number, step: number) => Math.round(value / step) * step;
const clamp = (value: number, min: number, max: number) => (min > max ? (min + max) / 2 : Math.min(max, Math.max(min, value)));
/** Goes a part of the way, and all of it when nobody would see the rest */
const glide = (from: number, to: number, ease: number, rest: number) => (Math.abs(to - from) <= rest ? to : from + (to - from) * ease);

// ─── Lifting ─────────────────────────────────────────────────────────────────

/** Takes an element out of the page to change where it is. Nothing is saved before `drop` */
function lift(element: HTMLElement) {
  const address = addressOf(element);
  const design = getDesign();
  const known = design.places[address];
  const layout = layoutNow();
  const unit = units();
  const base = baseOf(element);
  const place: Place = { ...known, z: Math.max(known?.z ?? 0, inFront(address)), base: { ...known?.base, ...base } };
  const spot: Spot = { x: 0, y: 0, ...known?.[layout] };
  const column = layout === "wide" ? element.closest<HTMLElement>(".side-column") : null;

  // Scripts of the site have styles on the elements too. Those come back afterwards
  const before = new Map<HTMLElement, Record<string, [value: string, priority: string]>>();
  const set = (on: HTMLElement, styles: Record<string, string | number>) => {
    const old = before.get(on) ?? {};
    before.set(on, old);
    for (const [name, value] of Object.entries(styles)) {
      old[name] ??= [on.style.getPropertyValue(name), on.style.getPropertyPriority(name)];
      on.style.setProperty(name, String(value), "important");
    }
  };
  const back = (on: HTMLElement, name: string) => {
    const was = before.get(on)?.[name];
    if (was) on.style.setProperty(name, ...was);
  };
  const undo = () => {
    for (const [on, old] of before) for (const name of Object.keys(old)) back(on, name);
    before.clear();
  };
  const show = () => {
    const width = spot.width && { width: `${spot.width * unit.x}px`, "max-width": "none", "flex-shrink": 0 };
    set(element, { translate: `${spot.x * unit.x}px ${spot.y * unit.y}px`, ...width, ...lying(spot) });
  };

  preview(undo);
  for (const [on, styles] of around(element, { z: place.z, base })) set(on, styles);
  show();
  const parent = bearing(element.parentElement);
  /** Puts its middle at a point of the window. A turned parent turns the way there as well */
  const middleTo = (to: Point) => {
    const now = element.getBoundingClientRect();
    const way = spin({ x: to.x - now.left - now.width / 2, y: to.y - now.top - now.height / 2 }, -parent.turn);
    if (Math.hypot(way.x, way.y) < 0.05) return;
    spot.x += way.x / parent.scale / unit.x;
    spot.y += way.y / parent.scale / unit.y;
    show();
  };

  return {
    element,
    spot,
    unit,
    show,
    middleTo,
    /** Gives it a layer of its own, so moving it paints nothing again. Not for scaling: a layer
     *  that grows is blurred */
    float: () => set(element, { "will-change": "translate" }),
    box: () => boxOf(element),
    /** How far it is from where it came from, in the window */
    away: () => spin({ x: spot.x * unit.x * parent.scale, y: spot.y * unit.y * parent.scale }, parent.turn),
    drop: (key = "") => {
      if (column) {
        const now = boxOf(element);
        // Outside of the left column it belongs to the page, and no longer scrolls with the column
        const { left, right } = column.getBoundingClientRect();
        const outside = now.x < left || now.x > right;
        if (outside !== Boolean(place.outside)) {
          place.outside = outside || undefined;
          const others = Object.entries(design.places).some(([key, other]) => key !== address && other.outside && other.wide);
          set(column, outside || others ? { position: "relative", top: 0 } : { position: "sticky", top: column.style.top });
          middleTo(now);
        }
      }
      if (spot.scale !== undefined || spot.turn !== undefined) {
        // The size and the angle it has without the visitor don't have to be saved
        const names = ["scale", "rotate"];
        names.forEach((name) => back(element, name));
        const plain = originalStyle(address, [address], names);
        show();
        if (spot.scale === (parseFloat(plain.scale) || 1)) delete spot.scale;
        if (spot.turn === (parseFloat(plain.rotate) || 0)) delete spot.turn;
      }
      const near = key === "nudge" ? NUDGED : HOME;
      const home = Math.abs(spot.x * unit.x) < near && Math.abs(spot.y * unit.y) < near && [spot.width, spot.scale, spot.turn].every((value) => value === undefined);
      const next: Place = { ...place, [layout]: home ? undefined : spot };
      const placed = next.wide ?? next.phone;
      putAt(address, placed && next, key);
      undo();
    },
    cancel: () => {
      endPreview(element);
      undo();
    },
  };
}
type Lifted = ReturnType<typeof lift>;

// ─── Snapping ────────────────────────────────────────────────────────────────

interface Edges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What something can line up with: the parts, the cards, and whatever is next to it */
function neighboursOf(element: HTMLElement): Edges[] {
  const all = new Set<Element>([
    ...document.querySelectorAll("main [data-part], main [data-item], .side-column, #content"),
    ...(element.parentElement?.children ?? []),
    ...(element.closest("[data-item]")?.querySelectorAll("a, p, ul, svg") ?? []),
  ]);
  return [...all]
    .filter((other) => !element.contains(other) && !other.closest(".site-controls, .grip") && other.getClientRects().length)
    .map((other) => {
      const { left, top, right, bottom } = other.getBoundingClientRect();
      return { left, right, top: top + scrollY, bottom: bottom + scrollY };
    });
}

interface Guide {
  axis: "x" | "y";
  at: number;
  from: number;
  to: number;
}

/** What something sticks to: a line on the page, and how far that is from its own middle */
type Held = Partial<Record<"x" | "y", { line: number; own: number }>>;

/** Moves the middle so that an edge or the middle lines up with something, and tells with what */
function snap(to: Point, width: number, height: number, neighbours: Edges[], held: Held) {
  const point = { ...to };
  const guides: Guide[] = [];
  const lines = (axis: "x" | "y") => {
    const [half, start, end, crossStart, crossEnd, lift, crossLift] =
      axis === "x"
        ? ([width / 2, "left", "right", "top", "bottom", 0, scrollY] as const)
        : ([height / 2, "top", "bottom", "left", "right", scrollY, 0] as const);
    const stuck = held[axis];
    delete held[axis];
    let best: { by: number; far: number; at: number; other: Edges } | undefined;
    for (const other of neighbours) {
      if (other.bottom - scrollY < 0 || other.top - scrollY > innerHeight) continue;
      const [a, b] = [other[start] - lift, other[end] - lift];
      for (const [own, line] of [[-half, a], [half, b], [0, (a + b) / 2], [-half, b], [half, a]]) {
        const by = line - (to[axis] + own);
        if (Math.abs(by) > LET_GO) continue;
        const same = stuck && Math.abs(stuck.line - line - lift) < 0.5 && Math.abs(stuck.own - own) < 0.5;
        const far = Math.abs(by) - (same ? LET_GO - NEAR : 0);
        if (far > NEAR || (best && far > best.far - 0.01)) continue;
        best = { by, far, at: line, other };
        held[axis] = { line: line + lift, own };
      }
    }
    if (!best) return;
    point[axis] += best.by;
    const across = axis === "x" ? to.y : to.x;
    const reach = axis === "x" ? height / 2 : width / 2;
    guides.push({
      axis,
      at: best.at,
      from: Math.min(best.other[crossStart] - crossLift, across - reach),
      to: Math.max(best.other[crossEnd] - crossLift, across + reach),
    });
  };
  lines("x");
  lines("y");
  return { point, guides };
}

/** The lines it sticks to. Both are there for the whole movement, because a new thing on top of
 *  something that moves makes the browser put its layers together again */
function startGuides() {
  const drawn = { x: document.createElement("i"), y: document.createElement("i") };
  for (const line of Object.values(drawn)) line.className = "guide";
  document.querySelector("#editor")?.append(drawn.x, drawn.y);
  return {
    draw: (guides: Guide[]) => {
      for (const axis of ["x", "y"] as const) {
        const guide = guides.find((one) => one.axis === axis);
        const { style, dataset } = drawn[axis];
        dataset.on = String(Boolean(guide));
        if (!guide) continue;
        const { at, from, to } = guide;
        style.translate = axis === "x" ? `${at}px ${from}px` : `${from}px ${at}px`;
        style[axis === "x" ? "height" : "width"] = `${to - from}px`;
      }
    },
    remove: () => Object.values(drawn).forEach((line) => line.remove()),
  };
}

// ─── The pointer ─────────────────────────────────────────────────────────────

let moving = false;
export const isMoving = () => moving;
/** What has to be in the same place as the element runs right after every step */
let along: (() => void) | undefined;
export function goAlong(run: () => void) {
  along = run;
  return () => {
    if (along === run) along = undefined;
  };
}

/** One frame of a movement. `ease` is the part of the way to go. Tells if it has arrived */
type Step = (at: Point, keys: { shift: boolean; free: boolean }, ease: number) => boolean;

/**
 * Follows the pointer until it lets go, and then glides to a stop. `begin` runs once it has
 * really moved, and returns what to do on every step. Escape puts everything back.
 */
function follow(down: PointerEvent, begin: () => { step: Step; lifted: Lifted; done?: () => void }) {
  let at: Point = { x: down.clientX, y: down.clientY };
  let keys = { shift: false, free: false };
  let going: ReturnType<typeof begin> | undefined;
  let frame = 0;
  let last = 0;
  let released = false;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const listening = new AbortController();
  const { signal } = listening;
  const gliding = new AbortController();

  const loop = (time: number) => {
    const push = at.y < EDGE ? at.y - EDGE : Math.max(0, at.y - innerHeight + EDGE);
    if (push && !released) scrollBy({ top: push / 4, behavior: "instant" });
    // The same speed on every screen, and no leap after a frame that took long
    const passed = last ? clamp(time - last, 0, 50) : 16;
    last = time;
    const arrived = going!.step(at, keys, calm ? 1 : 1 - Math.exp(-passed / SOFT));
    along?.();
    if (released && arrived) finish(true);
    else frame = requestAnimationFrame(loop);
  };
  const finish = (keep: boolean, caught = false) => {
    gliding.abort();
    cancelAnimationFrame(frame);
    if (keep) {
      if (!caught) going!.step(at, keys, 1);
      going!.lifted.drop();
    } else going!.lifted.cancel();
    going!.done?.();
    moving = false;
  };
  const stop = (keep: boolean) => {
    listening.abort();
    if (!going) return;
    document.body.classList.remove("moving");
    // Letting go counts as a click, which would pick something else
    const swallow = (click: Event) => (click.preventDefault(), click.stopImmediatePropagation());
    addEventListener("click", swallow, { capture: true, once: true });
    const letGo = () => setTimeout(() => removeEventListener("click", swallow, true));
    if (keep) letGo();
    else addEventListener("pointerup", letGo, { once: true });

    if (!keep) return finish(false);
    // Saving waits until it has arrived, or the last bit would stutter. Whoever goes on before
    // that finds it in its place, or catches it on the way
    released = true;
    for (const next of ["pointerdown", "keydown", "blur", "pagehide"])
      addEventListener(next, ({ type, target }) => finish(true, type === "pointerdown" && going!.lifted.element.contains(target as Element)), {
        signal: gliding.signal,
        capture: true,
      });
  };

  addEventListener("pointermove", (event) => {
    if (event.pointerId !== down.pointerId) return;
    at = { x: event.clientX, y: event.clientY };
    keys = { shift: event.shiftKey, free: event.ctrlKey || event.metaKey };
    if (going || Math.hypot(at.x - down.clientX, at.y - down.clientY) < FAR) return;
    moving = true;
    document.body.classList.add("moving");
    getSelection()?.removeAllRanges();
    going = begin();
    frame = requestAnimationFrame(loop);
  }, { signal });
  addEventListener("pointerup", (event) => event.pointerId === down.pointerId && stop(true), { signal });
  addEventListener("pointercancel", () => stop(false), { signal });
  addEventListener("blur", () => stop(false), { signal });
  addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !going) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    stop(false);
  }, { signal, capture: true });
}

/** Moves an element with the pointer */
function startMove(down: PointerEvent, element: HTMLElement, moved: () => void) {
  const box = boxOf(element);
  const grab = { x: down.clientX - box.x, y: down.clientY - box.y };
  follow(down, () => {
    const neighbours = neighboursOf(element);
    const height = root.scrollHeight;
    const lifted = lift(element);
    lifted.float();
    moved();
    const start = { x: box.x, y: box.y + scrollY };
    const { width, height: tall } = element.getBoundingClientRect();
    const away = lifted.away();
    const home = { x: box.x - away.x, y: box.y - away.y + scrollY };
    const own = { left: home.x - width / 2, right: home.x + width / 2, top: home.y - tall / 2, bottom: home.y + tall / 2 };
    const lines = [own, ...neighbours];
    const held: Held = {};
    const shown: Point = { x: box.x, y: box.y };
    const guides = startGuides();
    return {
      lifted,
      done: guides.remove,
      step: (at, { shift, free }, ease) => {
        const to = { x: at.x - grab.x, y: at.y - grab.y };
        // With shift it stays on one line
        if (shift && Math.abs(to.x - start.x) > Math.abs(to.y + scrollY - start.y)) to.y = start.y - scrollY;
        else if (shift) to.x = start.x;
        const passing = Math.hypot(to.x - shown.x, to.y - shown.y) > FAST;
        const { point, guides: found } = free || passing ? { point: to, guides: [] } : snap(to, width, tall, lines, held);
        // It stays on the page, or nobody could get it back
        point.x = clamp(point.x, width / 2, root.clientWidth - width / 2);
        point.y = clamp(point.y, tall / 2 - scrollY, height - tall / 2 - scrollY);
        shown.x = glide(shown.x, point.x, ease, 0.2);
        shown.y = glide(shown.y, point.y, ease, 0.2);
        lifted.middleTo(shown);
        guides.draw(found);
        return shown.x === point.x && shown.y === point.y;
      },
    };
  });
}

/** -1, 0 or 1 for left, middle and right, and the same from top to bottom */
export type Handle = Point | "turn";

const own = (element: HTMLElement, name: "scale" | "rotate") => parseFloat(getComputedStyle(element)[name]) || (name === "scale" ? 1 : 0);

/** Resizes or turns an element with one of the handles around it */
export function startHandle(down: PointerEvent, element: HTMLElement, handle: Handle) {
  follow(down, () => {
    const lifted = lift(element);
    const box = lifted.box();
    const from = { x: down.clientX, y: down.clientY };
    if (handle === "turn") {
      const angle = ({ x, y }: Point) => (Math.atan2(y - box.y, x - box.x) * 180) / Math.PI;
      const before = own(element, "rotate");
      let shown = before;
      return {
        lifted,
        step: (at, { shift, free }, ease) => {
          let turn = before + angle(at) - angle(from);
          turn = ((((turn + 180) % 360) + 360) % 360) - 180;
          const straight = round(turn, 15);
          turn = shift || (!free && Math.abs(turn - straight) < 3) ? straight : round(turn, 1);
          // The short way around
          const goal = shown + ((((turn - shown + 180) % 360) + 360) % 360) - 180;
          shown = glide(shown, goal, ease, 0.1);
          const arrived = shown === goal;
          lifted.spot.turn = arrived ? turn : shown;
          lifted.show();
          lifted.middleTo(box);
          return arrived;
        },
      };
    }

    // The other side stays where it is
    const fixed = pointOn(box, { x: -handle.x, y: -handle.y });
    if (handle.y) {
      const before = own(element, "scale");
      const far = pointOn(box, handle);
      const diagonal = { x: far.x - fixed.x, y: far.y - fixed.y };
      const length = Math.hypot(diagonal.x, diagonal.y) || 1;
      let shown = before;
      return {
        lifted,
        step: (at, _keys, ease) => {
          const along = ((far.x + at.x - from.x - fixed.x) * diagonal.x + (far.y + at.y - from.y - fixed.y) * diagonal.y) / length / length;
          const wanted = clamp(before * along, 0.2, 6);
          const scale = Math.abs(wanted - 1) < 0.03 ? 1 : Number(wanted.toFixed(3));
          shown = glide(shown, scale, ease, 0.2 / length);
          lifted.spot.scale = shown;
          lifted.show();
          const grown = shown / before;
          lifted.middleTo({ x: fixed.x + (diagonal.x / 2) * grown, y: fixed.y + (diagonal.y / 2) * grown });
          return shown === scale;
        },
      };
    }

    // The text gets new lines, so the height changes. The upper corner stays
    const corner = pointOn(box, { x: -handle.x, y: -1 });
    const before = element.offsetWidth;
    let shown = before;
    return {
      lifted,
      step: (at, _keys, ease) => {
        const way = spin({ x: at.x - from.x, y: at.y - from.y }, -box.turn).x * handle.x;
        const wanted = clamp(before + way / box.scale, 24, lifted.unit.x);
        shown = glide(shown, wanted, ease, 0.2);
        lifted.spot.width = shown / lifted.unit.x;
        lifted.show();
        const { width, height } = lifted.box();
        const middle = spin({ x: (handle.x * width) / 2, y: height / 2 }, box.turn);
        lifted.middleTo({ x: corner.x + middle.x, y: corner.y + middle.y });
        return shown === wanted;
      },
    };
  });
}

// ─── Without the pointer ─────────────────────────────────────────────────────

const arrows: Record<string, Point> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };

/** The arrow keys move by a pixel, with shift by ten. Tells if it was one */
export function nudge(event: KeyboardEvent, element: HTMLElement) {
  const way = arrows[event.key];
  if (!way || event.ctrlKey || event.metaKey || event.altKey) return false;
  const far = event.shiftKey ? 10 : 1;
  const lifted = lift(element);
  const { x, y } = lifted.box();
  lifted.middleTo({ x: x + way.x * far, y: y + way.y * far });
  lifted.drop("nudge");
  return true;
}

/** Scales or turns an element from a slider */
export function lay(element: HTMLElement, change: Pick<Spot, "scale" | "turn">, key: string) {
  const lifted = lift(element);
  const { x, y } = lifted.box();
  Object.assign(lifted.spot, change);
  lifted.show();
  lifted.middleTo({ x, y });
  lifted.drop(key);
}

// ─── What a press on the page does ───────────────────────────────────────────

/** Listens on the page: a click picks, a drag moves. Returns what stops it */
export function startHands(picked: () => HTMLElement | undefined, pick: (element: HTMLElement | undefined) => void) {
  const listening = new AbortController();
  const options = { signal: listening.signal, capture: true };
  // With data-live something keeps working, such as the button that opens a component in the Lab
  const skip = (target: Element) => !target.closest("main") || target.closest("[data-typing], [data-live], .grip, .site-controls");

  document.addEventListener("pointerdown", (event) => {
    const target = event.target as Element;
    if (skip(target)) return;
    // The components in the Lab hold still while they are edited
    event.stopPropagation();
    const now = picked();
    const inside = now?.contains(target) ? now : undefined;
    // On a touch screen a finger on the page scrolls it, and only moves what is picked
    if (event.button !== 0 || (event.pointerType === "touch" && !inside?.classList.contains("holdable"))) return;
    const element = inside ?? thingAt(target);
    if (!element) return;
    startMove(event, element, () => inside || pick(element));
  }, options);

  document.addEventListener("click", (event) => {
    const target = event.target as Element;
    // Enter on a link counts as a click too, but without a pointer. The keyboard has the list
    if (event.detail === 0) return;
    const grip = target.closest(".grip");
    if (grip) return pick(grip.parentElement!);
    if (skip(target)) return;
    event.preventDefault();
    event.stopPropagation();
    pick(aimAt(target, picked()));
  }, options);
  document.addEventListener("dragstart", (event) => !skip(event.target as Element) && event.preventDefault(), options);

  let hovered: HTMLElement | undefined;
  const hover = (next?: HTMLElement) => {
    if (next === hovered) return;
    hovered?.classList.remove("hovered");
    (hovered = next)?.classList.add("hovered");
  };
  document.addEventListener("pointerover", (event) => {
    const target = event.target as Element;
    const busy = moving || document.body.classList.contains("dragging") || event.pointerType === "touch";
    const next = busy || skip(target) ? undefined : aimAt(target, picked());
    hover(next === picked() ? undefined : next);
  }, options);

  return () => {
    listening.abort();
    hover();
  };
}
