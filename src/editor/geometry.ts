// Where an element is in the window, also when it or something around it is turned or scaled
import type { Point } from "@/lib/flood";

export interface Box extends Point {
  /** x and y are the middle. The size is the one on the screen, before turning */
  width: number;
  height: number;
  /** In degrees */
  turn: number;
  /** How much larger it is than without any scaling */
  scale: number;
}

/** How far everything from the element up to the page turns and scales it */
export function bearing(element: Element | null) {
  let turn = 0;
  let scale = 1;
  for (let at = element; at; at = at.parentElement) {
    const style = getComputedStyle(at);
    turn += parseFloat(style.rotate) || 0;
    scale *= parseFloat(style.scale) || 1;
    if (style.transform === "none") continue;
    const { a, b } = new DOMMatrix(style.transform);
    turn += (Math.atan2(b, a) * 180) / Math.PI;
    scale *= Math.hypot(a, b) || 1;
  }
  return { turn, scale };
}

/** The size of the element itself. Pictures made of lines only have a CSS size */
export function sizeOf(element: Element) {
  if (element instanceof HTMLElement) return { width: element.offsetWidth, height: element.offsetHeight };
  const { width, height } = getComputedStyle(element);
  return { width: parseFloat(width) || 0, height: parseFloat(height) || 0 };
}

export function boxOf(element: Element): Box {
  const { left, top, width, height } = element.getBoundingClientRect();
  const { turn, scale } = bearing(element);
  const middle = { x: left + width / 2, y: top + height / 2 };
  if (Math.abs(turn % 180) < 0.01) return { ...middle, width, height, turn, scale };
  const own = sizeOf(element);
  return { ...middle, width: own.width * scale, height: own.height * scale, turn, scale };
}

export const spin = ({ x, y }: Point, degrees: number): Point => {
  const angle = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
};

/** A point on the element: -1 is the left or upper edge, 0 the middle, 1 the right or lower edge */
export function pointOn({ x, y, width, height, turn }: Box, side: Point): Point {
  const way = spin({ x: (side.x * width) / 2, y: (side.y * height) / 2 }, turn);
  return { x: x + way.x, y: y + way.y };
}
