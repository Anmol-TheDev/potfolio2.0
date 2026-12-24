// Built for https://github.com/starc007/ui-components (pull request 22).
// Only the colours changed, to follow the themes of this site.
import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";

export function ExpandableCode({ children }: { children?: React.ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState<boolean | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;

    const checkHeight = () => {
      if (el.scrollHeight > 320) {
        setCanExpand(true);
      } else {
        setCanExpand(false);
      }
    };

    const observer = new ResizeObserver(checkHeight);
    observer.observe(el);
    checkHeight(); // Initial check

    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative">
      <div
        ref={contentRef}
        className={cn(
          "transition-all duration-300",
          expanded
            ? "max-h-[640px] overflow-auto"
            : canExpand === false
              ? "max-h-none"
              : "max-h-[320px] overflow-hidden",
        )}
      >
        {children}
      </div>
      {!expanded && canExpand && (
        <div className="absolute bottom-0 left-0 right-0 flex h-32 items-end justify-center bg-gradient-to-t from-[rgb(var(--color-fill))] to-transparent pb-4">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="rounded-full border border-solid border-skin-muted bg-skin-button-muted px-4 py-1.5 text-xs font-medium text-skin-base shadow-sm transition-colors hover:border-own"
          >
            Expand Code
          </button>
        </div>
      )}
    </div>
  );
}
