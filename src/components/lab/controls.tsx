// The controls around the components in the Lab. They all follow the staged slider:
// 44 px high, a label on the left, the control in the middle, the value on the right
import { useEffect, useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Remix Icon, like the icons on the rest of the site
const icons = {
  article: "M20 22H4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1m-1-2V4H5v16zM7 6h4v4H7zm0 6h10v2H7zm0 4h10v2H7zm6-9h4v2h-4z",
  check: "m10 15.17l9.192-9.191l1.414 1.414L10 17.999l-6.364-6.364l1.414-1.414z",
  code: "m24 12l-5.657 5.657l-1.414-1.414L21.172 12l-4.243-4.243l1.414-1.414zM2.828 12l4.243 4.243l-1.414 1.414L0 12l5.657-5.657L7.07 7.757zm6.96 9H7.66l6.552-18h2.128z",
  copy: "M7 6V3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3v3c0 .552-.45 1-1.007 1H4.007A1 1 0 0 1 3 21l.003-14c0-.552.45-1 1.006-1zM5.002 8L5 20h10V8zM9 6h8v10h2V4H9z",
  github: "M12.001 2c-5.525 0-10 4.475-10 10a9.99 9.99 0 0 0 6.837 9.488c.5.087.688-.213.688-.476c0-.237-.013-1.024-.013-1.862c-2.512.463-3.162-.612-3.362-1.175c-.113-.288-.6-1.175-1.025-1.413c-.35-.187-.85-.65-.013-.662c.788-.013 1.35.725 1.538 1.025c.9 1.512 2.337 1.087 2.912.825c.088-.65.35-1.087.638-1.337c-2.225-.25-4.55-1.113-4.55-4.938c0-1.088.387-1.987 1.025-2.687c-.1-.25-.45-1.275.1-2.65c0 0 .837-.263 2.75 1.024a9.3 9.3 0 0 1 2.5-.337c.85 0 1.7.112 2.5.337c1.913-1.3 2.75-1.024 2.75-1.024c.55 1.375.2 2.4.1 2.65c.637.7 1.025 1.587 1.025 2.687c0 3.838-2.337 4.688-4.562 4.938c.362.312.675.912.675 1.85c0 1.337-.013 2.412-.013 2.75c0 .262.188.574.688.474A10.02 10.02 0 0 0 22 12c0-5.525-4.475-10-10-10",
  npm: "M20.001 3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-16a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm-3 4h-10v10h5V9.5h2.5V17h2.5z",
  plant: "M5.998 3a7 7 0 0 1 6.913 5.895A6.48 6.48 0 0 1 17.498 7h4.5v2.5a6.5 6.5 0 0 1-6.5 6.5h-2.5v5h-2v-8h-2a7 7 0 0 1-7-7V3zm14 6h-2.5a4.5 4.5 0 0 0-4.5 4.5v.5h2.5a4.5 4.5 0 0 0 4.5-4.5zm-14-4h-2v1a5 5 0 0 0 5 5h2v-1a5 5 0 0 0-5-5",
  play: "M19.376 12.416L8.777 19.482A.5.5 0 0 1 8 19.066V4.934a.5.5 0 0 1 .777-.416l10.599 7.066a.5.5 0 0 1 0 .832",
  scatter: "M14 4.438A2.437 2.437 0 0 0 16.438 2h1.125A2.437 2.437 0 0 0 20 4.438v1.125A2.437 2.437 0 0 0 17.563 8h-1.125A2.437 2.437 0 0 0 14 5.563zM1 11a6 6 0 0 0 6-6h2a6 6 0 0 0 6 6v2a6 6 0 0 0-6 6H7a6 6 0 0 0-6-6zm3.876 1A8.04 8.04 0 0 1 8 15.124A8.04 8.04 0 0 1 11.124 12A8.04 8.04 0 0 1 8 8.876A8.04 8.04 0 0 1 4.876 12m12.374 2A3.25 3.25 0 0 1 14 17.25v1.5A3.25 3.25 0 0 1 17.25 22h1.5A3.25 3.25 0 0 1 22 18.75v-1.5A3.25 3.25 0 0 1 18.75 14z",
};

export type IconName = keyof typeof icons;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-[18px] shrink-0", className)} aria-hidden="true">
      <path fill="currentColor" d={icons[name]} />
    </svg>
  );
}

// ─── Buttons ─────────────────────────────────────────────────────────────────

const looks = {
  /** The one thing to do with this component */
  primary: "border-black/30 bg-primary font-semibold text-primary-foreground hover:brightness-110",
  quiet:
    "border-foreground/15 bg-foreground/[0.06] font-medium text-foreground hover:border-foreground/30 hover:bg-foreground/[0.12]",
};

// Shaped like a key: it has an edge at the bottom, and goes down when pressed
const key =
  "inline-flex h-11 select-none items-center justify-center gap-2 whitespace-nowrap rounded-md border-0 border-b-[3px] border-solid px-4 text-sm no-underline transition-[background-color,border-color,filter] duration-150 active:border-b active:[translate:0_2px]";

interface KeyProps {
  look?: keyof typeof looks;
  icon?: IconName;
}

export function Button({ look = "quiet", icon, className, children, ...rest }: KeyProps & ComponentProps<"button">) {
  return (
    <button type="button" data-ccursor className={cn(key, looks[look], className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function LinkButton({ look = "quiet", icon, className, children, href, ...rest }: KeyProps & ComponentProps<"a">) {
  return (
    <a
      href={href}
      data-ccursor
      className={cn(key, looks[look], "max-lg:flex-1 max-lg:px-3", className)}
      {...(href?.startsWith("http") && { target: "_blank", rel: "noopener" })}
      {...rest}
    >
      {icon && <Icon name={icon} className="max-lg:hidden" />}
      {children}
    </a>
  );
}

export function CopyButton({ text, label = "Copy", ...rest }: { text: string; label?: string } & Omit<ComponentProps<typeof Button>, "icon" | "children" | "onClick">) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      // Not allowed, or the page isn't on https
      setState("failed");
    }
  };

  return (
    <Button icon={state === "copied" ? "check" : "copy"} onClick={copy} {...rest}>
      <span aria-live="polite">
        {state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy" : label}
      </span>
    </Button>
  );
}

// ─── Rows ────────────────────────────────────────────────────────────────────

/** A row like the staged slider, for any other control */
export function Row({ label, value, htmlFor, children }: { label: string; value?: string; htmlFor?: string; children: ReactNode }) {
  const Label = htmlFor ? "label" : "span";
  return (
    <div className="flex flex-wrap items-center gap-y-2.5 rounded-md border border-foreground/10 bg-foreground/[0.04] px-3.5 py-3 lg:h-11 lg:flex-nowrap lg:py-0">
      <Label htmlFor={htmlFor} className="flex-1 whitespace-nowrap text-[13px] text-muted-foreground lg:w-[130px] lg:flex-none">
        {label}
      </Label>
      <div className="order-last flex basis-full lg:order-none lg:flex-1 lg:basis-0">{children}</div>
      {/* Also there without a value, so all rows end at the same line */}
      <span className="shrink-0 text-right text-[13px] tabular-nums text-muted-foreground lg:min-w-14 lg:pl-3.5">
        {value}
      </span>
    </div>
  );
}

interface Option<T> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedProps<T> {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** Radio buttons in a row. The marker slides to the one you pick */
export function Segmented<T extends string>({ label, options, value, onChange, className }: SegmentedProps<T>) {
  const name = useId();
  const picked = options.findIndex((option) => option.value === value);

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("relative grid auto-cols-fr grid-flow-col rounded border border-foreground/10 bg-foreground/[0.07]", className)}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 rounded-[3px] bg-foreground/[0.26] transition-transform duration-200 ease-out motion-reduce:transition-none"
        style={{ width: `${100 / options.length}%`, transform: `translateX(${picked * 100}%)` }}
      />
      {options.map((option) => (
        <label key={option.value} className="relative flex">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="peer absolute inset-0 m-0 h-full w-full appearance-none rounded-[3px]"
          />
          <span className="pointer-events-none relative flex min-h-8 flex-1 items-center justify-center gap-2 px-3 text-[13px] text-muted-foreground transition-colors peer-checked:font-medium peer-checked:text-foreground peer-hover:text-foreground">
            {option.icon}
            {option.label}
          </span>
        </label>
      ))}
    </div>
  );
}
