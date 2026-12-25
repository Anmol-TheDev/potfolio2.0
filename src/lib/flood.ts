// The one big movement of the editor: a new look spreads over the page from where it was made
export interface Point {
  x: number;
  y: number;
}

const root = document.documentElement;
let running = 0;

export const middleOf = (element: Element): Point => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};

/** Changes the page, and shows the result in a circle that grows from the point */
export async function flood({ x, y }: Point, change: () => void) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();

  running++;
  root.classList.add("flood");
  const transition = document.startViewTransition(change);
  try {
    await transition.ready;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
      { duration: 550, easing: "cubic-bezier(0.3, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
    );
  } catch {
    // Skipped, for example because the next one started. The change is made anyway
  }
  await transition.finished.catch(() => {});
  if (!--running) root.classList.remove("flood");
}
