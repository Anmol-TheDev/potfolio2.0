import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Button, CopyButton } from "@/components/lab/controls";
import { StagedSlider } from "@/components/lab/StagedSlider";
import { change, elementOf, getDesign, originals, partCss, partsHere, reset, subscribe } from "./design";
import { parts, wholePage, type Part } from "./parts";

const makers = { me: "Built by me", others: "Borrowed" };

/** All three buttons on one line */
const small = "flex-1 !h-10 !px-2 !text-[0.8125rem] disabled:pointer-events-none disabled:opacity-45";

const isPhone = () => matchMedia("(max-width: 767.98px)").matches;

/** Goes up when the window or the theme changes, because the page's own values change with them */
function usePageChanges() {
  const [changes, setChanges] = useState(0);
  useEffect(() => {
    const update = () => setChanges((count) => count + 1);
    const theme = new MutationObserver(update);
    theme.observe(document.body, { attributeFilter: ["data-theme"] });
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    addEventListener("resize", update);
    return () => {
      theme.disconnect();
      removeEventListener("resize", update);
    };
  }, []);
  return changes;
}

function Credit({ part }: { part: Part }) {
  return (
    <p className="text-xs leading-relaxed text-muted-foreground">
      {part.by && (
        <b data-by={part.by} className="editor-maker mr-2 font-semibold">
          {makers[part.by]}
        </b>
      )}
      {part.credit?.map(({ text, link }) => (
        <span key={text}>
          {text}
          {link && (
            <>
              {" "}
              <a
                href={link.href}
                className="text-foreground underline decoration-dotted underline-offset-4"
                {...(link.href.startsWith("http") && { target: "_blank", rel: "noopener" })}
              >
                {link.name}
              </a>
              .
            </>
          )}{" "}
        </span>
      ))}
      {!part.by && !part.credit && "Part of the page's structure."}
    </p>
  );
}

function Css({ code }: { code: string }) {
  return (
    <pre
      tabIndex={0}
      aria-label="CSS of your changes"
      className="m-0 h-28 overflow-y-auto whitespace-pre-wrap break-words rounded-md max-md:h-auto bg-foreground/[0.05] p-3 font-mono text-xs leading-relaxed text-foreground"
    >
      <code>
        {!code && <span className="token-comment">{"/* Move a slider, and its CSS appears here */"}</span>}
        {code.split("\n").map((line, i) => {
          const [, name, value] = line.match(/^(\s+[\w-]+:)(.+)$/) ?? [];
          return (
            <span key={i}>
              {name ? (
                <>
                  <span className="token-tag">{name}</span>
                  <span className="token-string">{value}</span>
                </>
              ) : (
                line
              )}
              {"\n"}
            </span>
          );
        })}
      </code>
    </pre>
  );
}

export function Panel({ onClose }: { onClose: () => void }) {
  const design = useSyncExternalStore(subscribe, getDesign);
  const [part, setPart] = useState<Part>(wholePage);
  const [side, setSide] = useState<"left" | "right">("right");
  const panel = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const changes = usePageChanges();

  const here = useMemo(partsHere, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `changes` stands for the page itself
  const before = useMemo(() => originals(part), [part, changes]);
  const controls = part.controls.filter((control) => !control.wide || !isPhone());
  const css = partCss(part);
  const edited = Object.keys(design).length > 0;
  // "Size of everything" changes the rem. The panel is made of rems, and this keeps its size
  const zoom = 16 / (design["page.size-of-everything"] ?? 16);

  const pick = (next: Part, scroll: boolean) => {
    setPart(next);
    body.current?.scrollTo(0, 0);
    const element = elementOf(next);
    if (!element) return;
    // The panel moves to the other column, so it never covers what is being edited
    setSide(element.closest(".side-column") ? "right" : "left");
    if (scroll || isPhone()) element.scrollIntoView({ block: "start" });
  };

  // The page is something to pick from now: a click selects a part and does nothing else
  useEffect(() => {
    const click = (event: MouseEvent) => {
      // Enter on a link counts as a click too, but without a pointer. The keyboard has the list
      if (event.detail === 0) return;
      const id = (event.target as Element).closest<HTMLElement>("[data-part]")?.dataset.part;
      const picked = parts.find((candidate) => candidate.id === id);
      if (!picked) return;
      event.preventDefault();
      event.stopPropagation();
      pick(picked, false);
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, []);

  useEffect(() => {
    for (const { id, name, by } of here) {
      const element = document.querySelector<HTMLElement>(`[data-part="${id}"]`);
      if (!element) continue;
      element.dataset.name = name;
      if (by) element.dataset.by = by;
    }
  }, [here]);

  useEffect(() => {
    const element = elementOf(part);
    element?.classList.add("picked");
    return () => element?.classList.remove("picked");
  }, [part]);

  // Runs before the Ctrl K menu hears the key, so Escape only closes the one on top
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      const menu = document.querySelector<HTMLElement>("#hotkeypad");
      if (event.key === "Escape" && menu?.style.visibility !== "visible") onClose();
    };
    document.addEventListener("keydown", escape, true);
    return () => document.removeEventListener("keydown", escape, true);
  }, [onClose]);

  const focusPanel = () => panel.current?.focus({ preventScroll: true });
  useEffect(focusPanel, []);

  // The button that was pressed is disabled now, so the focus needs a new place
  const undo = (what?: Part) => {
    reset(what);
    focusPanel();
  };

  return (
    <aside
      ref={panel}
      id="editor"
      tabIndex={-1}
      aria-label="Edit this site"
      data-side={side}
      className="editor font-sans text-foreground"
      style={{ zoom, "--zoom": zoom } as CSSProperties}
    >
      <header className="flex items-center gap-3 p-3 pl-4">
        <label className="flex min-w-0 flex-1 items-center gap-3 text-sm font-semibold">
          Editing
          <select
            value={part.id}
            onChange={(event) => pick(here.find(({ id }) => id === event.target.value)!, true)}
            className="min-w-0 flex-1 appearance-auto rounded-md border border-solid border-foreground/20 bg-background px-2.5 py-2 text-sm font-medium text-foreground"
          >
            {here.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-label="Close the editor"
          onClick={onClose}
          className="flex size-9 items-center justify-center rounded-md text-foreground hover:bg-foreground/10"
        >
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
            <path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      <div ref={body} className="editor-body grid auto-rows-max gap-3 pb-3 pl-4 pr-2 max-md:pr-4">
        {part === wholePage && (
          <p className="text-sm leading-relaxed text-foreground">
            This is the real page. Click any part of it, then change it here.
          </p>
        )}
        <Credit part={part} />
        <div className="grid gap-1.5">
          {controls.map((control) => (
            <StagedSlider
              key={`${part.id}.${control.id}`}
              stacked
              config={{ ...control, defaultVal: before[control.id] }}
              value={design[`${part.id}.${control.id}`] ?? before[control.id]}
              onChange={(value) => change(part, control, value)}
            />
          ))}
        </div>
      </div>

      <footer className="grid gap-3 rounded-none border-0 border-t border-solid border-foreground/10 p-4 pt-3">
        <Css code={css} />
        <div className="flex gap-2">
          <CopyButton text={css} label="Copy CSS" disabled={!css} className={small} />
          <Button onClick={() => undo(part)} disabled={!css} className={small}>
            Reset part
          </Button>
          <Button onClick={() => undo()} disabled={!edited} className={small}>
            Reset all
          </Button>
        </div>
      </footer>
    </aside>
  );
}
