import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { cn } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface HeadingNode {
  id: string;
  text: string;
  level: "h2" | "h3";
  children: HeadingNode[];
  index: number;
}

export interface ScrollspyTOCProps {
  /**
   * The page content to wrap. The component will scan this
   * content for headings and render a TOC sidebar alongside it.
   */
  children: React.ReactNode;
  /**
   * The CSS selectors for the headings to track: sections first, then the ones
   * inside a section. Defaults to ["h2", "h3"].
   */
  headingSelectors?: [string, string];
  /**
   * Scroll the content in a box of its own, instead of following the page.
   */
  contained?: boolean;
  /**
   * Optional className for the outer wrapper div.
   */
  className?: string;
}

type ContentRef = React.RefObject<HTMLElement | null>;

interface TOCItemProps {
  node: HeadingNode;
  isActive: boolean;
  isChildActive: boolean;
  onClick: (id: string) => void;
}

interface AnimatedSVGPathProps {
  headings: HeadingNode[];
  activeId: string | null;
  totalItems: number;
  prefersReducedMotion: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ITEM_HEIGHT = 36;
const H3_INDENT = 14;
const PATH_X_TRACK = 8;
const PATH_CURVE = 10;
const TEXT_INDENT = 20;

// ─── Scrolling ────────────────────────────────────────────────────────────────

/** Where the reader is, in the page or in the content's own box */
function getView(box: HTMLElement | null) {
  const el = box ?? document.documentElement;
  return {
    top: box ? box.getBoundingClientRect().top : 0,
    height: el.clientHeight,
    scrollY: el.scrollTop,
    scrollHeight: el.scrollHeight,
  };
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

function useHeadings(containerRef: ContentRef, [sections, subsections]: [string, string]): HeadingNode[] {
  const [headings, setHeadings] = useState<HeadingNode[]>([]);
  const selectorsJoined = `${sections},${subsections}`;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function collect() {
      const els = Array.from(container!.querySelectorAll(selectorsJoined)) as HTMLElement[];

      // Auto-assign IDs
      els.forEach((el, i) => {
        if (!el.id) {
          el.id = `toc-heading-${i}-${el.textContent?.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")}`;
        }
      });

      // Build tree
      const roots: HeadingNode[] = [];
      let lastH2: HeadingNode | null = null;
      let flatIndex = 0;

      els.forEach((el) => {
        const node: HeadingNode = {
          id: el.id,
          text: el.textContent || "",
          level: el.matches(sections) ? "h2" : "h3",
          children: [],
          index: flatIndex++,
        };
        if (node.level === "h2") {
          roots.push(node);
          lastH2 = node;
        } else if (lastH2) {
          lastH2.children.push(node);
        }
      });

      // Re-index flat
      let fi = 0;
      roots.forEach((h2) => {
        h2.index = fi++;
        h2.children.forEach((h3) => { h3.index = fi++; });
      });

      setHeadings(roots);
    }

    collect();

    const mo = new MutationObserver(collect);
    mo.observe(container, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [containerRef, sections, selectorsJoined]);

  return headings;
}

function useActiveHeading(headings: HeadingNode[], boxRef: ContentRef | null) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);

  const flatIds = useMemo(() => {
    const ids: string[] = [];
    headings.forEach((h2) => {
      ids.push(h2.id);
      h2.children.forEach((h3) => ids.push(h3.id));
    });
    return ids;
  }, [headings]);

  useEffect(() => {
    if (!flatIds.length) return;
    const box = boxRef?.current ?? null;

    const handleScroll = () => {
      let currentActiveId: string | null = null;

      const { top, height, scrollY, scrollHeight } = getView(box);
      const distanceFromBottom = scrollHeight - (scrollY + height);
      const start = Math.min(150, height * 0.3);

      // When near the bottom of the page, headings at the end may never
      // reach the top threshold (150px at most). Gradually relax the threshold
      // so items activate naturally as they enter the viewport.
      const bottomZone = height * 0.6;
      let threshold: number;
      if (distanceFromBottom < bottomZone) {
        const t = 1 - distanceFromBottom / bottomZone;
        threshold = start + t * (height * 0.75 - start);
      } else {
        threshold = start;
      }

      for (const id of flatIds) {
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top - top <= threshold) {
            currentActiveId = id;
          } else {
            break;
          }
        }
      }

      if (!currentActiveId && flatIds.length > 0) {
        currentActiveId = flatIds[0];
      }

      if (currentActiveId !== activeIdRef.current) {
        activeIdRef.current = currentActiveId;
        setActiveId(currentActiveId);
      }
    };

    const scroller = box ?? window;
    scroller.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => scroller.removeEventListener("scroll", handleScroll);
  }, [flatIds, boxRef]);

  return activeId;
}

// ─── SVG Path Generation ──────────────────────────────────────────────────────

function buildSVGPath(headings: HeadingNode[], totalItems: number) {
  if (!totalItems) return "";

  const getY = (idx: number) => idx * ITEM_HEIGHT + ITEM_HEIGHT / 2;
  const getX = (level: "h2" | "h3") => (level === "h2" ? PATH_X_TRACK : PATH_X_TRACK + H3_INDENT);

  let d = "";
  let prevX = PATH_X_TRACK;
  let prevY = getY(0);
  let first = true;

  headings.forEach((h2) => {
    const x = getX("h2");
    const y = getY(h2.index);

    if (first) {
      d += `M ${x} ${y}`;
      first = false;
    } else {
      const cy1 = prevY + PATH_CURVE;
      const cy2 = y - PATH_CURVE;
      d += ` C ${prevX} ${cy1}, ${x} ${cy2}, ${x} ${y}`;
    }
    prevX = x; prevY = y;

    h2.children.forEach((h3) => {
      const hx = getX("h3");
      const hy = getY(h3.index);
      d += ` C ${prevX} ${prevY + PATH_CURVE}, ${hx} ${hy - PATH_CURVE}, ${hx} ${hy}`;
      prevX = hx; prevY = hy;
    });
  });

  return d;
}

// ─── Components ───────────────────────────────────────────────────────────────

function TOCItem({ node, isActive, isChildActive, onClick }: TOCItemProps) {
  const isH2 = node.level === "h2";
  const indent = isH2 ? 0 : H3_INDENT;

  const handleClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onClick(node.id);
  }, [node.id, onClick]);

  return (
    <div style={{ paddingLeft: indent + TEXT_INDENT }}>
      <a
        href={`#${node.id}`}
        onClick={handleClick}
        className={cn(
          "group flex items-center gap-2 no-underline relative rounded-md px-2 transition-colors duration-150",
          "hover:text-foreground",
          isActive ? "text-foreground" : isChildActive ? "text-foreground/80" : "text-muted-foreground",
        )}
        aria-current={isActive ? "location" : undefined}
        style={{ height: ITEM_HEIGHT }}
      >
        <span
          className={cn(
            "line-clamp-2 rounded-none leading-tight",
            isH2 ? "text-[13px]" : "text-xs",
            isActive ? "font-medium" : "font-normal",
          )}
        >
          {node.text}
        </span>
      </a>
    </div>
  );
}

/** One highlight for the whole list, so it can slide from entry to entry */
function ActiveBackground({ node }: { node: HeadingNode }) {
  return (
    <div
      className="absolute right-0 top-0 rounded-md bg-muted transition-[transform,left] duration-200 motion-reduce:transition-none"
      style={{
        left: TEXT_INDENT + (node.level === "h2" ? 0 : H3_INDENT),
        height: ITEM_HEIGHT,
        transform: `translateY(${node.index * ITEM_HEIGHT}px)`,
      }}
    />
  );
}

function AnimatedSVGPath({ headings, activeId, totalItems, prefersReducedMotion }: AnimatedSVGPathProps) {
  const trackRef = useRef<SVGPathElement>(null);
  const activeRef = useRef<SVGPathElement>(null);
  const [pathLength, setPathLength] = useState(0);
  const rafRef = useRef<number>(0);

  const pathD = useMemo(() => buildSVGPath(headings, totalItems), [headings, totalItems]);
  const svgHeight = totalItems * ITEM_HEIGHT;

  // Measure the real path length once the path is rendered
  useEffect(() => {
    if (trackRef.current) {
      setPathLength(trackRef.current.getTotalLength());
    }
  }, [pathD]);

  const activeIndex = useMemo(() => {
    if (!activeId) return 0;
    for (const h2 of headings) {
      if (h2.id === activeId) return h2.index;
      for (const h3 of h2.children) {
        if (h3.id === activeId) return h3.index;
      }
    }
    return 0;
  }, [activeId, headings]);

  // --- Fill from top down to active item ---
  const currentFill = useRef(0);
  const targetFill = useRef(0);

  useEffect(() => {
    if (pathLength <= 0) return;
    const progress = totalItems > 1 ? activeIndex / (totalItems - 1) : 0;
    const halfItem = pathLength / Math.max(1, totalItems) / 2;
    targetFill.current = progress * pathLength + halfItem;
  }, [activeIndex, pathLength, totalItems]);

  useEffect(() => {
    if (pathLength <= 0 || !activeRef.current) return;

    const el = activeRef.current;

    // Runs until the fill has arrived, then stops
    const animate = () => {
      const diff = targetFill.current - currentFill.current;
      const arrived = prefersReducedMotion || Math.abs(diff) < 0.5;
      currentFill.current = arrived ? targetFill.current : currentFill.current + diff * 0.12;
      el.style.strokeDasharray = `${currentFill.current} ${pathLength}`;
      if (!arrived) rafRef.current = requestAnimationFrame(animate);
    };

    animate();
    return () => cancelAnimationFrame(rafRef.current);
  }, [activeIndex, pathLength, totalItems, prefersReducedMotion]);

  if (!pathD || !svgHeight) return null;

  return (
    <svg
      width={PATH_X_TRACK + H3_INDENT + 4}
      height={svgHeight}
      className="absolute left-0 top-0 overflow-visible pointer-events-none"
      aria-hidden="true"
    >
      {/* Background track line */}
      <path
        ref={trackRef}
        d={pathD}
        fill="none"
        strokeWidth={1.5}
        className="stroke-muted-foreground/30"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Active fill from top to current item */}
      <path
        ref={activeRef}
        d={pathD}
        fill="none"
        strokeWidth={2}
        className="stroke-primary"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          strokeDasharray: `0 ${pathLength}`,
          strokeDashoffset: 0,
        }}
      />
    </svg>
  );
}

// ─── Main Wrapper Component ──────────────────────────────────────────────────

export function ScrollspyTOC({
  children,
  headingSelectors = ["h2", "h3"],
  contained = false,
  className,
}: ScrollspyTOCProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const boxRef = contained ? contentRef : null;
  const headings = useHeadings(contentRef, headingSelectors);
  const activeId = useActiveHeading(headings, boxRef);
  const [manualActive, setManualActive] = useState<string | null>(null);
  
  const prefersReducedMotion = useMemo(() => {
    if (typeof window !== "undefined") {
      return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    }
    return false;
  }, []);

  const effectiveActive = manualActive || activeId;

  const goTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const box = contained ? contentRef.current : null;
    const { top, scrollY } = getView(box);
    (box ?? window).scrollTo({
      top: scrollY + el.getBoundingClientRect().top - top - (box ? 24 : 100),
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
    setManualActive(id);
  }, [contained, prefersReducedMotion]);

  // A clicked heading stays marked while the page scrolls there. The next scroll clears it
  useEffect(() => {
    if (!manualActive) return;
    const scroller = (contained && contentRef.current) || window;
    const clear = () => setManualActive(null);
    let arrived: ReturnType<typeof setTimeout>;

    const wait = () => {
      clearTimeout(arrived);
      arrived = setTimeout(() => {
        scroller.removeEventListener("scroll", wait);
        scroller.addEventListener("scroll", clear, { once: true });
      }, 150);
    };

    scroller.addEventListener("scroll", wait, { passive: true });
    wait();
    return () => {
      clearTimeout(arrived);
      scroller.removeEventListener("scroll", wait);
      scroller.removeEventListener("scroll", clear);
    };
  }, [manualActive, contained]);

  const totalItems = useMemo(() => {
    let c = 0;
    headings.forEach((h2) => { c++; c += h2.children.length; });
    return c;
  }, [headings]);

  const activeNode = headings
    .flatMap((h2) => [h2, ...h2.children])
    .find(({ id }) => id === effectiveActive);

  return (
    <div
      className={cn(
        contained ? "flex flex-col-reverse lg:flex-row" : "flex gap-12 max-w-[1100px] mx-auto px-6 py-12",
        className,
      )}
    >
      {/* Content area — children go here */}
      <article
        ref={contentRef}
        className={cn("min-w-0 lg:flex-1", contained && "relative overflow-y-auto")}
        {...(contained && { tabIndex: 0, role: "region", "aria-label": "Scrollable content" })}
      >
        {children}
      </article>

      {/* TOC Sidebar — auto-generated. Its space is there from the start, so the content doesn't jump */}
      <aside className={cn("shrink-0 lg:w-[220px]", !contained && "hidden lg:block")}>
        {headings.length > 0 && (
          <nav
            className={cn(
              "font-sans",
              !contained &&
                "sticky top-20 max-h-[calc(100vh-100px)] overflow-y-auto overflow-x-hidden scrollbar-none",
            )}
            aria-label="Table of contents"
          >
            <p className="text-[11px] font-medium tracking-wider uppercase text-muted-foreground mb-3 pl-5">
              On this page
            </p>
            <div className="relative pl-0.5">
              {activeNode && <ActiveBackground node={activeNode} />}
              <AnimatedSVGPath
                headings={headings}
                activeId={effectiveActive}
                totalItems={totalItems}
                prefersReducedMotion={prefersReducedMotion}
              />
              <div className="relative">
                {headings.map((h2) => {
                  const h2Active = effectiveActive === h2.id;
                  const childActive = h2.children.some((h3) => effectiveActive === h3.id);

                  return (
                    <div key={h2.id}>
                      <TOCItem
                        node={h2}
                        isActive={h2Active}
                        isChildActive={childActive}
                        onClick={goTo}
                      />
                      {h2.children.map((h3) => (
                        <TOCItem
                          key={h3.id}
                          node={h3}
                          isActive={effectiveActive === h3.id}
                          isChildActive={false}
                          onClick={goTo}
                        />
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          </nav>
        )}
      </aside>
    </div>
  );
}
