// The buttons of the editor. They only have a picture, their name shows when they are pointed at
import type { ComponentProps, ReactNode } from "react";

const icons = {
  undo: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
  original: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
  done: "m5 12.5 5 5L19.5 7",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  text: "M5 7V5h14v2M12 5v14M9 19h6",
  shape: "M4 20v-8a8 8 0 0 1 8-8h8",
  space: "M4 4h16M4 20h16M12 8v8M9.5 10.5 12 8l2.5 2.5M9.5 13.5 12 16l2.5-2.5",
  hide: "m3 3 18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.7 3.6M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2",
  out: "M9 14 4 9l5-5M4 9h7a9 9 0 0 1 9 9v2",
};
export type EditorIcon = keyof typeof icons;

export const Picture = ({ name, className = "size-5" }: { name: EditorIcon; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill="none" stroke="currentColor" strokeWidth={name === "more" ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" d={icons[name]} />
  </svg>
);

/** A pot of paint with the colours of the page or of a part */
export const Paint = () => <span className="paint-dot" aria-hidden="true" />;

export function Tool({ icon, label, children, ...rest }: { icon?: EditorIcon; label: string; children?: ReactNode } & ComponentProps<"button">) {
  return (
    <button type="button" aria-label={label} className="tool" {...rest}>
      {icon ? <Picture name={icon} /> : children}
    </button>
  );
}
