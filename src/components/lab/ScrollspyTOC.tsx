import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref, type RefObject } from "react";
import { cn } from "@/lib/utils";

export interface ScrollspyTOCProps {
  /** The content. The list next to it is made from the headings in here */
  children: ReactNode;
  /** The headings to list: sections first, then the ones inside a section */
  headingSelectors?: [section: string, subsection: string];
  /** Scroll the content in a box of its own, instead of following the page */
  contained?: boolean;
  className?: string;
}

interface Heading {
  id: string;
  text: string;
  nested: boolean;
}

// ─── The headings ────────────────────────────────────────────────────────────

/** All headings in the content. It looks again when the content changes */
function useHeadings(content: RefObject<HTMLElement | null>, [section, subsection]: [string, string]) {
  const [headings, setHeadings] = useState<Heading[]>([]);

  useEffect(() => {
    const collect = () => {
      const found = [...content.current!.querySelectorAll<HTMLElement>(`${section},${subsection}`)].map((heading, i) => {
        const text = heading.textContent ?? "";
        // A link needs something to point at
        heading.id ||= `toc-${i}-${text.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
        return { id: heading.id, text, nested: !heading.matches(section) };
      });
      setHeadings((before) => (JSON.stringify(before) === JSON.stringify(found) ? before : found));
    };
    collect();
    const changes = new MutationObserver(collect);
    changes.observe(content.current!, { childList: true, subtree: true });
    return () => changes.disconnect();
  }, [content, section, subsection]);

  return headings;
}

/** How far someone has read, counted in headings: 2.5 is halfway from the third to the fourth */
function readUpTo(headings: Heading[], box: HTMLElement | null) {
  const { scrollTop, scrollHeight, clientHeight: height } = box ?? document.documentElement;
  const longest = scrollHeight - height;
  if (longest < 1) return 0;

  // Reading happens at an invisible mark near the top. It starts at the very top, and moves down
  // to the bottom near the end, because the last headings can never come up to it
  const near = Math.min(150, height * 0.3);
  const end = Math.min(height * 0.6, longest);
  const late = Math.max(0, 1 - (longest - scrollTop) / end);
  const usual = Math.min(near, scrollTop);
  const mark = usual + late * (height - usual);

  const top = box?.getBoundingClientRect().top ?? 0;
  const tops = headings.map(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) - top);
  const now = tops.findLastIndex((at) => at <= mark + 1);
  if (now < 0) return 0;
  return now === tops.length - 1 ? now : now + Math.min(1, Math.max(0, mark - tops[now]) / (tops[now + 1] - tops[now]));
}

// ─── The line ────────────────────────────────────────────────────────────────

const ROW = 36;
const LEFT = 8;
const INDENT = 14;
/** Half the height of a bend */
const BEND = 12;

/** The length of a bend, by walking along it in small steps */
const bendLength = (() => {
  const at = (t: number) => [INDENT * (3 * t * t - 2 * t ** 3), 2 * BEND * (1.5 * t * (1 - t) + t ** 3)];
  let length = 0;
  for (let i = 0; i < 64; i++) {
    const [[x, y], [nextX, nextY]] = [at(i / 64), at((i + 1) / 64)];
    length += Math.hypot(nextX - x, nextY - y);
  }
  return length;
})();

const leftOf = ({ nested }: Heading) => LEFT + (nested ? INDENT : 0);
const middleOf = (index: number) => (index + 0.5) * ROW;

/** One path from the first heading to the last. It's straight next to a heading, and bends in between */
function drawLine(headings: Heading[]) {
  let d = `M${leftOf(headings[0])} ${middleOf(0)}`;
  /** How long the path is up to every heading */
  const stops = [0];
  headings.slice(1).forEach((heading, i) => {
    const [from, to, edge] = [leftOf(headings[i]), leftOf(heading), (i + 1) * ROW];
    if (from !== to) d += `V${edge - BEND}C${from} ${edge} ${to} ${edge} ${to} ${edge + BEND}`;
    d += `V${middleOf(i + 1)}`;
    stops.push(stops[i] + (from === to ? ROW : ROW - 2 * BEND + bendLength));
  });
  return { d, stops, length: stops.at(-1)! };
}

interface LineHandle {
  /** Where the fill has to go, counted in headings */
  goTo: (reading: number) => void;
}

/** The line fills up to where someone reads. The drop at its tip is a very short dash with round
 *  ends, so it follows every bend, and gets longer the faster it moves */
function Line({ headings, shown, ref }: { headings: Heading[]; shown: boolean; ref: Ref<LineHandle> }) {
  const { d, stops, length } = useMemo(() => drawLine(headings), [headings]);
  const fill = useRef<SVGPathElement>(null);
  const drop = useRef<SVGPathElement>(null);
  const halo = useRef<SVGPathElement>(null);
  const move = useRef({ at: 0, speed: 0, goal: 0, frame: 0, time: 0 });

  const paint = useCallback(() => {
    const { at, speed } = move.current;
    const long = Math.min(26, Math.abs(speed) * 0.045);
    const start = Math.max(0, Math.min(length, speed > 0 ? at - long : at));
    fill.current!.style.strokeDasharray = `${Math.max(0, at)} ${length * 2}`;
    for (const { style } of [drop.current!, halo.current!]) {
      // A dash without any length isn't drawn everywhere
      style.strokeDasharray = `${Math.max(0.01, Math.min(long, length - start))} ${length * 2}`;
      style.strokeDashoffset = `${-start}`;
    }
  }, [length]);

  useImperativeHandle(ref, () => ({
    goTo: (reading) => {
      const now = move.current;
      const index = Math.min(stops.length - 1, Math.floor(reading));
      now.goal = stops[index] + ((stops[index + 1] ?? stops[index]) - stops[index]) * (reading - index);
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        Object.assign(now, { at: now.goal, speed: 0 });
        return paint();
      }
      if (now.frame) return;
      now.time = 0;
      // A spring pulls the tip to its goal. It runs until it's there
      const step = (time: number) => {
        const passed = now.time ? Math.min(0.032, (time - now.time) / 1000) : 0.016;
        now.time = time;
        now.speed += ((now.goal - now.at) * 190 - now.speed * 25) * passed;
        now.at += now.speed * passed;
        const arrived = Math.abs(now.goal - now.at) < 0.05 && Math.abs(now.speed) < 0.5;
        if (arrived) Object.assign(now, { at: now.goal, speed: 0 });
        paint();
        now.frame = arrived ? 0 : requestAnimationFrame(step);
      };
      now.frame = requestAnimationFrame(step);
    },
  }), [stops, paint]);

  useEffect(() => {
    const now = move.current;
    paint();
    return () => {
      cancelAnimationFrame(now.frame);
      now.frame = 0;
    };
  }, [paint]);

  // With this the browser counts the dashes in the same lengths as `stops`
  const path = { d, pathLength: length, fill: "none", strokeLinecap: "round" as const };
  const tip = cn("stroke-primary transition-opacity delay-500 duration-500 motion-reduce:transition-none", !shown && "opacity-0");

  return (
    <svg
      width={LEFT * 2 + INDENT}
      height={headings.length * ROW}
      className="pointer-events-none absolute left-0 top-0 overflow-visible rounded-none"
      aria-hidden="true"
    >
      {/* Draws itself from the top when the list comes into view */}
      <path
        {...path}
        strokeWidth={1.5}
        className="stroke-foreground/20 transition-[stroke-dashoffset] duration-1000 ease-in-out motion-reduce:transition-none"
        style={{ strokeDasharray: length, strokeDashoffset: shown ? 0 : length }}
      />
      <path {...path} ref={fill} strokeWidth={2} className={tip} />
      <path {...path} ref={halo} strokeWidth={17} className={tip} strokeOpacity={0.18} />
      <path {...path} ref={drop} strokeWidth={8} className={tip} />
    </svg>
  );
}

// ─── The list ────────────────────────────────────────────────────────────────

export function ScrollspyTOC({ children, headingSelectors = ["h2", "h3"], contained = false, className }: ScrollspyTOCProps) {
  const content = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const line = useRef<LineHandle>(null);
  const headings = useHeadings(content, headingSelectors);
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(false);
  /** A clicked heading counts as read up to, also when the content can't scroll that far */
  const clicked = useRef<{ index: number; arrived: boolean } | null>(null);

  useEffect(() => {
    if (!headings.length) return;
    const box = contained ? content.current : null;
    let timer: ReturnType<typeof setTimeout>;

    const update = () => {
      const reading = clicked.current?.index ?? readUpTo(headings, box);
      line.current?.goTo(reading);
      setActive(Math.floor(reading + 0.001));
    };
    const scrolled = () => {
      const click = clicked.current;
      if (click?.arrived) clicked.current = null;
      else if (click) {
        // The click still scrolls. Whatever scrolls after that is someone reading on
        clearTimeout(timer);
        timer = setTimeout(() => (click.arrived = true), 150);
      }
      update();
    };

    const scroller = box ?? window;
    scroller.addEventListener("scroll", scrolled, { passive: true });
    // Also when it appears, for example in a tab that opens
    const resized = new ResizeObserver(update);
    resized.observe(content.current!);
    const seen = new IntersectionObserver((entries) => setShown(entries.at(-1)!.isIntersecting));
    seen.observe(nav.current!);

    return () => {
      clearTimeout(timer);
      scroller.removeEventListener("scroll", scrolled);
      resized.disconnect();
      seen.disconnect();
    };
  }, [headings, contained]);

  const goTo = (index: number) => {
    const heading = document.getElementById(headings[index].id);
    if (!heading) return;
    const box = contained ? content.current : null;
    const from = box ? box.getBoundingClientRect().top + 24 : 100;
    clicked.current = { index, arrived: false };
    // Nothing scrolls when it's already there
    setTimeout(() => clicked.current?.index === index && (clicked.current.arrived = true), 1200);
    line.current?.goTo(index);
    setActive(index);
    (box ?? window).scrollBy({
      top: heading.getBoundingClientRect().top - from,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  return (
    <div className={cn(contained ? "flex flex-col-reverse lg:flex-row" : "mx-auto flex max-w-[1100px] gap-12 px-6 py-12", className)}>
      <article
        ref={content}
        className={cn("min-w-0 lg:flex-1", contained && "relative overflow-y-auto")}
        {...(contained && { tabIndex: 0, role: "region", "aria-label": "Scrollable content" })}
      >
        {children}
      </article>

      {/* Its space is there from the start, so the content doesn't jump */}
      <aside className={cn("shrink-0 lg:w-[220px]", !contained && "hidden lg:block")}>
        {headings.length > 0 && (
          <nav
            ref={nav}
            aria-label="Table of contents"
            className={cn("font-sans", !contained && "sticky top-20 max-h-[calc(100vh-100px)] overflow-y-auto overflow-x-hidden scrollbar-none")}
          >
            <p className="mb-2 pl-7 text-sm font-semibold text-foreground">On this page</p>
            <div className="relative rounded-none">
              <Line ref={line} headings={headings} shown={shown} />
              {headings.map(({ id, text, nested }, index) => (
                <a
                  key={id}
                  href={`#${id}`}
                  aria-current={index === active ? "location" : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    goTo(index);
                  }}
                  className={cn(
                    "relative flex items-center rounded-md pr-2 no-underline transition-[color,translate] duration-300 hover:text-foreground motion-reduce:transition-none",
                    nested ? "pl-[42px] text-xs" : "pl-7 text-[13px]",
                    index === active ? "translate-x-1 text-foreground" : index < active ? "text-foreground/85" : "text-foreground/65",
                  )}
                  style={{ height: ROW }}
                >
                  <span className="line-clamp-2 rounded-none leading-tight">{text}</span>
                </a>
              ))}
            </div>
          </nav>
        )}
      </aside>
    </div>
  );
}
