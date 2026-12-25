// The frame around what is picked, with its handles, and the bar next to it. Both are placed by
// hand all the time, because the page below them moves for many reasons.
import { useEffect, useRef, type ReactNode } from "react";
import { boxOf } from "./geometry";
import { Picture } from "./icons";
import { goAlong, isMoving, startHandle, type Handle } from "./move";
import { isPhone } from "./place";

/** Space between the element and its frame */
const AIR = 4;
/** Room for the dock at the bottom, and between things */
const DOCK = 84;
const GAP = 14;
/** The widest thing the bar opens, and a bit */
const TRAY = 360;

const corners: [name: string, handle: Exclude<Handle, "turn">][] = [
  ["nw", { x: -1, y: -1 }],
  ["ne", { x: 1, y: -1 }],
  ["sw", { x: -1, y: 1 }],
  ["se", { x: 1, y: 1 }],
];
const sides: typeof corners = [
  ["w", { x: -1, y: 0 }],
  ["e", { x: 1, y: 0 }],
];

interface Props {
  element: HTMLElement;
  name: string;
  /** Picks what is around it. Nothing when it is a part */
  onOut?: () => void;
  /** While a control is open the bar holds still, or the control would run away from the pointer */
  still: boolean;
  children: ReactNode;
}

export function Frame({ element, name, onOut, still, children }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const hold = useRef(still);
  hold.current = still;

  useEffect(() => {
    let running = 0;
    let last = "";
    let scrolled = -1;
    let height = 0;
    const place = () => {
      const gone = !element.isConnected || !element.getClientRects().length;
      frame.current!.hidden = gone;
      if (gone) return void (bar.current!.hidden = true);

      const box = boxOf(element);
      const { left, right, top, bottom } = element.getBoundingClientRect();
      const [width, tall] = [box.width + AIR * 2, box.height + AIR * 2];
      const now = [box.x, box.y, width, tall, box.turn].map((value) => value.toFixed(1)).join();
      const moved = now !== last;
      if (moved) {
        last = now;
        const { style, dataset } = frame.current!;
        style.width = `${width}px`;
        style.height = `${tall}px`;
        style.translate = `${box.x - width / 2}px ${box.y - tall / 2}px`;
        style.rotate = `${box.turn}deg`;
        // Small things have no room for all handles
        dataset.small = String(width < 44 || tall < 26);
      }

      // The bar: below the element, or above it, or at the bottom of the window
      const own = bar.current!;
      const away = isMoving() || (!isPhone() && (bottom < 0 || top > innerHeight));
      if (own.hidden !== away) own.hidden = away;
      if (away || (hold.current && scrolled === scrollY && height === innerHeight && last !== "")) return;
      [scrolled, height] = [scrollY, innerHeight];
      const floor = innerHeight - DOCK;
      let y = bottom + AIR + GAP;
      if (y + own.offsetHeight > floor) y = top - AIR - GAP - 26 - own.offsetHeight;
      if (y < 8) y = floor - own.offsetHeight - 8;
      const x = Math.min(Math.max((left + right - own.offsetWidth) / 2, 8), innerWidth - own.offsetWidth - 8);
      own.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
      // What the bar opens goes to where there is more room. Next to the element if it can, so it
      // doesn't cover what is being changed,
      const up = y + own.offsetHeight / 2 > (floor + 8) / 2;
      // or the bar
      const from = Math.min(left - AIR - GAP, x - GAP / 2);
      const to = Math.max(right + AIR + GAP, x + own.offsetWidth + GAP / 2);
      const beside = innerWidth - to > TRAY ? "right" : from > TRAY ? "left" : "";
      const long = beside ? own.offsetHeight : -16;
      own.dataset.up = String(up);
      own.dataset.beside = beside;
      const sizes = {
        "--room": up ? y + long - 8 : floor - y - own.offsetHeight + long,
        "--middle": x + own.offsetWidth / 2,
        "--aside": beside === "right" ? to - x : x + own.offsetWidth - from,
      };
      for (const [name, value] of Object.entries(sizes)) own.style.setProperty(name, `${Math.round(value)}px`);
    };
    // While the element is moved, the frame has to be with it in the same picture
    const stop = goAlong(place);
    const loop = () => {
      running = requestAnimationFrame(loop);
      if (!isMoving()) place();
    };
    loop();
    place();
    return () => {
      stop();
      cancelAnimationFrame(running);
    };
  }, [element]);

  const handle = ([side, way]: (typeof corners)[number]) => (
    <i key={side} className={`handle handle-${side}`} onPointerDown={({ nativeEvent }) => grab(nativeEvent, way)} />
  );
  const grab = (event: PointerEvent, way: Handle) => {
    if (event.button !== 0) return;
    event.preventDefault();
    startHandle(event, element, way);
  };

  return (
    <>
      <div ref={frame} className="frame">
        {corners.map(handle)}
        {/* The lines of a picture have no width of their own */}
        {element instanceof HTMLElement && sides.map(handle)}
        <i className="handle handle-turn" onPointerDown={({ nativeEvent }) => grab(nativeEvent, "turn")} />
        <button type="button" className="frame-name" disabled={!onOut} aria-label={onOut ? `${name}. Pick what is around it` : name} onClick={onOut}>
          {onOut && <Picture name="out" className="size-3" />}
          {name}
        </button>
      </div>
      <div ref={bar} className="bar">
        {children}
      </div>
    </>
  );
}
