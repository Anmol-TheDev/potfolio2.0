import { useEffect, useRef, type RefObject } from "react";

/** Runs when a component can be seen: at the start, and every time the row around it opens */
export function useShown(inside: RefObject<HTMLElement | null>, run: () => void) {
  const latest = useRef(run);
  latest.current = run;

  useEffect(() => {
    const row = inside.current!.closest("details");
    const look = () => {
      if (!row || row.open) latest.current();
    };
    look();
    row?.addEventListener("toggle", look);
    return () => row?.removeEventListener("toggle", look);
  }, [inside]);
}
