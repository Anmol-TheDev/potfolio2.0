import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type CSSProperties } from "react";
import { Button, CopyButton, Segmented } from "@/components/lab/controls";
import { StagedSlider } from "@/components/lab/StagedSlider";
import { flood, middleOf, type Point } from "@/lib/flood";
import { currentTheme, themes } from "@/lib/themes";
import { startArranging } from "./arrange";
import { CssTab } from "./CssTab";
import {
  canRedo,
  canUndo,
  change,
  clearElement,
  compare,
  elementOf,
  getDesign,
  isEdited,
  isHidden,
  isPartEdited,
  isSaved,
  isTouched,
  originals,
  originalStyle,
  partCss,
  partsHere,
  pour,
  redo,
  replace,
  reset,
  setCss,
  setStyle,
  subscribe,
  undo,
} from "./design";
import { Fields } from "./fields";
import { checkup } from "./health";
import { groupsFor, needsBlock, type Group } from "./look";
import { parts, wholePage, type Part } from "./parts";
import { addressOf, alikeAddressOf, find, nameOf, pickable, stepFrom, trail } from "./pick";
import { startPouring } from "./pour";
import { surprise } from "./surprise";
import { canType, isTyping, startTyping, stopTyping, typeableAt } from "./typing";

const makers = { me: "Built by me", others: "Borrowed" };

/** All three buttons on one line */
const small = "flex-1 !h-10 !px-2 !text-[0.8125rem] disabled:pointer-events-none disabled:opacity-45";

const isPhone = () => matchMedia("(max-width: 767.98px)").matches;
const isDragging = () => document.body.classList.contains("dragging");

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

const icons = {
  undo: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
  original: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
  close: "M6 6l12 12M18 6 6 18",
  out: "M12 19V5M6 11l6-6 6 6",
  in: "M12 5v14M6 13l6 6 6-6",
  next: "M5 12h14M13 6l6 6-6 6",
};

function IconButton({ icon, label, ...rest }: { icon: keyof typeof icons; label: string } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="flex size-9 shrink-0 touch-none select-none items-center justify-center rounded-md text-foreground hover:bg-foreground/10 disabled:pointer-events-none disabled:opacity-35 aria-pressed:bg-foreground/20"
      {...rest}
    >
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
        <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d={icons[icon]} />
      </svg>
    </button>
  );
}

/** Shows the page without the changes for as long as it is held */
function CompareButton({ disabled }: { disabled: boolean }) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!held) return;
    compare(true);
    const release = () => setHeld(false);
    const events = ["pointerup", "pointercancel", "keyup", "blur"];
    events.forEach((name) => addEventListener(name, release));
    return () => {
      events.forEach((name) => removeEventListener(name, release));
      compare(false);
    };
  }, [held]);
  return (
    <IconButton
      icon="original"
      label="Hold to see the original"
      disabled={disabled}
      aria-pressed={held}
      onPointerDown={() => setHeld(true)}
      onKeyDown={(event) => [" ", "Enter"].includes(event.key) && setHeld(true)}
      onContextMenu={(event) => event.preventDefault()}
    />
  );
}

/** Drag a theme onto the page, or click it to use it on the part that is being edited */
function Themes({ part, own, onPour }: { part: Part; own?: string; onPour: (part: Part, theme: string | undefined, at: Point) => void }) {
  const page = part === wholePage;
  const picked = page ? currentTheme() : own;
  return (
    <div className="grid gap-3 rounded-md border border-foreground/10 bg-foreground/[0.04] px-3.5 pb-3.5 pt-3">
      <p className="flex justify-between text-[0.8125rem] text-muted-foreground">
        <span>Theme</span>
        <span aria-live="polite">{themes.find(({ value }) => value === picked)?.name ?? "Same as the page"}</span>
      </p>
      <div role="group" aria-label="Theme" className="pots !flex-nowrap justify-between !gap-0">
        {!page && (
          <button
            type="button"
            className="pot pot-none"
            aria-label="Same as the page"
            title="Same as the page"
            aria-pressed={!picked}
            onClick={({ currentTarget }) => picked && onPour(part, undefined, middleOf(currentTarget))}
          />
        )}
        {themes.map((theme) => (
          <button
            key={theme.value}
            type="button"
            className="pot"
            data-theme={theme.value}
            aria-label={theme.name}
            title={theme.name}
            aria-pressed={theme.value === picked}
            onPointerDown={({ nativeEvent, currentTarget }) =>
              startPouring(nativeEvent, currentTarget, theme, (target, at) => onPour(target, theme.value, at))
            }
            onClick={({ currentTarget }) => theme.value !== picked && onPour(part, theme.value, middleOf(currentTarget))}
          />
        ))}
      </div>
    </div>
  );
}

const pips = [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]];

function SurpriseButton({ onRoll }: { onRoll: (at: Point) => string }) {
  const [rolls, setRolls] = useState(0);
  const [name, setName] = useState("");
  return (
    <div className="grid gap-2">
      <Button
        look="primary"
        onClick={({ currentTarget }) => {
          setName(onRoll(middleOf(currentTarget)));
          setRolls((count) => count + 1);
        }}
      >
        {/* A new key starts the animation again */}
        <svg key={rolls} viewBox="0 0 24 24" className={`size-5 ${rolls ? "rolled" : ""}`} aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
          {pips.map(([cx, cy]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="1.7" fill="currentColor" />
          ))}
        </svg>
        Surprise me
      </Button>
      <p aria-live="polite" className="text-center text-xs text-muted-foreground">
        {name || "A whole new look. Undo brings yours back."}
      </p>
    </div>
  );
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
      aria-label="CSS of the controls"
      className="m-0 max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-foreground/[0.05] p-3 font-mono text-xs leading-relaxed text-foreground"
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

/** What is wrong with the page, a moment after the last change */
function useCheckup(design: unknown, changes: unknown) {
  const [found, setFound] = useState<string[]>([]);
  useEffect(() => {
    const timer = setTimeout(() => setFound(isEdited(getDesign()) && !isTyping() && !isDragging() ? checkup() : []), 900);
    return () => clearTimeout(timer);
  }, [design, changes]);
  return found;
}

const tabs = [
  { value: "design" as const, label: "Design" },
  { value: "css" as const, label: "CSS" },
];

/** Everything about one element inside a part */
function ElementDesign({ element, one, alike, changes }: { element: HTMLElement; one: string; alike?: string; changes: unknown }) {
  const design = useSyncExternalStore(subscribe, getDesign);
  const [all, setAll] = useState(false);
  const address = all && alike ? alike : one;
  const groups = useMemo(() => groupsFor(element), [element]);
  const original = useMemo(() => {
    const names = ["display", "text-align", "font-size", ...groups.flatMap(({ colours, fields }) => [...colours.map(({ property }) => property), ...fields.flatMap((field) => Object.keys(field.css(field.min, () => "")))])];
    return originalStyle(one, alike ? [one, alike] : [one], names);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `changes` stands for the page itself
  }, [one, alike, groups, changes]);

  // What is set for one goes before what is set for all, like on the page
  const own = { ...(alike && design.styles[alike]), ...(!all && design.styles[one]) };
  const set = (group: Group, id: string, css: Record<string, string | undefined>) =>
    setStyle(address, needsBlock(group) && original.display === "inline" ? { ...css, display: "inline-block" } : css, id);

  return (
    <>
      {alike && (
        <Segmented
          label="What changes"
          options={[
            { value: "one", label: "Only this" },
            { value: "all", label: `All ${document.querySelectorAll(alike).length} like it` },
          ]}
          value={all ? "all" : "one"}
          onChange={(value) => setAll(value === "all")}
        />
      )}
      {groups.map((group) => (
        <Fields key={group.name} group={group} own={own} original={(property) => original[property] ?? ""} onChange={set} />
      ))}
    </>
  );
}

interface Picked {
  part: Part;
  /** The address of an element inside the part */
  inside?: string;
}

export function Panel({ onClose }: { onClose: () => void }) {
  const design = useSyncExternalStore(subscribe, getDesign);
  const [{ part, inside }, setPicked] = useState<Picked>({ part: wholePage });
  const [tab, setTab] = useState<"design" | "css">("design");
  const [side, setSide] = useState<"left" | "right">("left");
  const panel = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const changes = usePageChanges();
  const warnings = useCheckup(design, changes);

  const here = useMemo(partsHere, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `changes` stands for the page itself
  const before = useMemo(() => originals(part), [part, changes]);
  const controls = part.controls.filter((control) => !control.wide || !isPhone());
  const css = partCss(part);
  const edited = isEdited(design);
  // "Size of everything" changes the rem. The panel is made of rems, and this keeps its size
  const zoom = 16 / (design.values["page.size-of-everything"] ?? 16);

  const partElement = elementOf(part);
  const element = inside ? find(inside) : undefined;
  const alike = useMemo(() => {
    const address = element && alikeAddressOf(element);
    return address && address !== inside && document.querySelectorAll(address).length > 1 ? address : undefined;
  }, [element, inside]);
  // The whole page can't be hidden, and neither can the way back to the original
  const address = inside ?? (part === wholePage ? "main" : `[data-part="${part.id}"]`);
  const addresses = alike ? [address, alike] : [address];
  const name = element ? nameOf(element) : part.name;
  const hidden = isHidden(address);

  const pick = (next: Part, scroll: boolean) => {
    setPicked({ part: next });
    body.current?.scrollTo(0, 0);
    const target = elementOf(next);
    if (!target) return;
    // The panel moves to the other column, so it never covers what is being edited
    setSide(target.closest(".side-column") ? "right" : "left");
    if (scroll || isPhone()) target.scrollIntoView({ block: "start" });
  };
  const pickInside = (target?: HTMLElement) => {
    if (!target) return;
    const own = parts.find(({ id }) => id === target.closest<HTMLElement>("[data-part]")?.dataset.part);
    if (!own) return;
    if (target.hasAttribute("data-part")) return pick(own, false);
    setPicked({ part: own, inside: addressOf(target) });
    target.scrollIntoView({ block: "nearest" });
  };

  // The page is something to pick from now: a click selects a part, and in the part that is
  // selected it picks what is under the pointer
  const partNow = useRef(part);
  partNow.current = part;
  useEffect(() => {
    const click = (event: MouseEvent) => {
      const target = event.target as Element;
      // Enter on a link counts as a click too, but without a pointer. The keyboard has the list
      if (event.detail === 0 || target.closest("[data-typing]")) return;
      const id = target.closest<HTMLElement>("[data-part]")?.dataset.part;
      const picked = parts.find((candidate) => candidate.id === id);
      if (!picked) return;
      event.preventDefault();
      event.stopPropagation();
      const element = pickable(target);
      if (picked === partNow.current && element && !target.closest(".grip")) pickInside(element);
      else pick(picked, false);
    };
    const type = (event: MouseEvent) => {
      const target = event.target as Element;
      const element = target.closest("[data-typing]") ? undefined : typeableAt(target);
      if (!element) return;
      event.preventDefault();
      startTyping(element, { x: event.clientX, y: event.clientY });
    };
    let hovered: HTMLElement | undefined;
    const hover = (event: PointerEvent) => {
      const element = isDragging() ? undefined : pickable(event.target as Element);
      const next = element?.closest<HTMLElement>("[data-part]")?.dataset.part === partNow.current.id ? element : undefined;
      if (next === hovered) return;
      hovered?.classList.remove("hovered");
      (hovered = next)?.classList.add("hovered");
    };
    document.addEventListener("click", click, true);
    document.addEventListener("dblclick", type, true);
    document.addEventListener("pointerover", hover);
    return () => {
      stopTyping(true);
      hovered?.classList.remove("hovered");
      document.removeEventListener("click", click, true);
      document.removeEventListener("dblclick", type, true);
      document.removeEventListener("pointerover", hover);
    };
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
    const marked = [partElement, element];
    marked.forEach((target) => target?.classList.add("picked"));
    return () => marked.forEach((target) => target?.classList.remove("picked"));
  }, [partElement, element]);

  useEffect(startArranging, []);

  const pourOn = (target: Part, theme: string | undefined, at: Point) => {
    flood(at, () => {
      pour(target, theme);
      if (target !== part) pick(target, false);
    });
  };
  const roll = (at: Point) => {
    const { name, design, theme } = surprise(here);
    flood(at, () => replace(design, theme));
    return name;
  };

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const typing = (event.target as Element).closest?.("input[type=text], textarea, [data-typing]");
      const key = event.key.toLowerCase();
      if (!(event.ctrlKey || event.metaKey) || event.altKey || typing || isDragging()) return;
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      if (key === "y" || event.shiftKey) redo();
      else undo();
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  // Runs before the Ctrl K menu hears the key, so Escape only closes the one on top
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      const menu = document.querySelector<HTMLElement>("#hotkeypad");
      // While something is dragged or typed, Escape puts it back
      if (event.key !== "Escape" || isDragging() || isTyping() || menu?.style.visibility === "visible") return;
      if (inside) setPicked({ part });
      else onClose();
    };
    document.addEventListener("keydown", escape, true);
    return () => document.removeEventListener("keydown", escape, true);
  }, [onClose, inside, part]);

  const focusPanel = () => panel.current?.focus({ preventScroll: true });
  useEffect(focusPanel, []);

  // The button that was pressed is disabled now, so the focus needs a new place
  const clear = (what: "this" | "all") => {
    if (what === "all") reset();
    else if (inside) clearElement(addresses);
    else reset(part);
    focusPanel();
  };

  const steps = element ? { out: stepFrom(element, "out"), in: stepFrom(element, "in"), next: stepFrom(element, "next") } : undefined;
  const crumb = "max-w-40 truncate rounded px-1.5 py-1 hover:bg-foreground/10";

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
      <header className="flex items-center gap-0.5 p-3 pl-4">
        <label className="mr-1.5 flex min-w-0 flex-1">
          <span className="sr-only">Editing</span>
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
        <IconButton icon="undo" label="Undo" disabled={!canUndo()} onClick={undo} />
        <IconButton icon="redo" label="Redo" disabled={!canRedo()} onClick={redo} />
        <CompareButton disabled={!edited} />
        <IconButton icon="close" label="Close the editor" onClick={onClose} />
      </header>

      <div className="grid gap-2 px-4 pb-3">
        {element && steps && (
          <div className="flex items-center">
            <nav aria-label="Where you are" className="-ml-1.5 flex min-w-0 flex-1 flex-wrap items-center text-[0.8125rem]">
              <button type="button" className={crumb} onClick={() => setPicked({ part })}>
                {part.name}
              </button>
              {trail(element).map((step) => (
                <span key={addressOf(step)} className="flex min-w-0 items-center">
                  <span aria-hidden="true" className="text-muted-foreground">/</span>
                  <button type="button" className={`${crumb} ${step === element ? "font-semibold" : ""}`} aria-current={step === element || undefined} onClick={() => pickInside(step)}>
                    {nameOf(step)}
                  </button>
                </span>
              ))}
            </nav>
            <IconButton icon="out" label="Pick what is around it" disabled={!steps.out} onClick={() => pickInside(steps.out)} />
            <IconButton icon="in" label="Pick what is inside" disabled={!steps.in} onClick={() => pickInside(steps.in)} />
            <IconButton icon="next" label="Pick the next one" disabled={!steps.next} onClick={() => pickInside(steps.next)} />
          </div>
        )}
        <Segmented label="How to edit" options={tabs} value={tab} onChange={setTab} />
      </div>

      <div ref={body} className="editor-body grid auto-rows-max gap-3 pb-3 pl-4 pr-2 max-md:pr-4">
        {part !== wholePage && partElement && tab === "design" && (
          <div className="flex gap-2">
            {element && canType(element) && (
              <Button className={small} onClick={() => startTyping(element)}>
                Edit text
              </Button>
            )}
            {!element && (
              <Button className={small} onClick={() => pickInside(stepFrom(partElement, "in"))}>
                Look inside
              </Button>
            )}
            <Button className={small} aria-pressed={hidden} onClick={() => setStyle(address, { display: hidden ? undefined : "none" })}>
              {hidden ? "Show again" : "Hide"}
            </Button>
          </div>
        )}
        {tab === "css" ? (
          <CssTab key={address} address={address} name={name} source={design.css[address] ?? ""} onChange={(source) => setCss(address, source)}>
            <p className="text-xs text-muted-foreground">From the controls of {part.name}:</p>
            <Css code={css} />
            <CopyButton text={css} label="Copy CSS" disabled={!css} className={small} />
          </CssTab>
        ) : element && inside ? (
          <ElementDesign key={inside} element={element} one={inside} alike={alike} changes={changes} />
        ) : (
          <>
            {part.hint && <p className="text-sm leading-relaxed text-foreground">{part.hint}</p>}
            <div className="grid gap-1.5">
              <Themes part={part} own={design.themes[part.id]} onPour={pourOn} />
              {part === wholePage && (
                <div className="py-1.5">
                  <SurpriseButton onRoll={roll} />
                </div>
              )}
              {controls.map((control) => (
                <StagedSlider
                  key={`${part.id}.${control.id}`}
                  stacked
                  config={{ ...control, defaultVal: before[control.id] }}
                  value={design.values[`${part.id}.${control.id}`] ?? before[control.id]}
                  onChange={(value) => change(part, control, value)}
                />
              ))}
            </div>
            <Credit part={part} />
          </>
        )}
      </div>

      <footer className="grid gap-3 rounded-none border-0 border-t border-solid border-foreground/10 p-4 pt-3">
        {warnings.length > 0 && (
          <div role="status" className="flex items-start gap-3 text-xs leading-relaxed text-foreground">
            <div className="grid flex-1 gap-1">
              {warnings.slice(0, 2).map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </div>
            <button type="button" className="underline decoration-dotted underline-offset-4" onClick={undo}>
              Undo
            </button>
          </div>
        )}
        <div className="flex gap-2">
          <Button onClick={() => clear("this")} disabled={inside ? !isTouched(addresses) : !isPartEdited(part)} className={small}>
            {inside ? "Reset this" : "Reset part"}
          </Button>
          <Button onClick={() => clear("all")} disabled={!edited} className={small}>
            Reset all
          </Button>
        </div>
        <p className="text-center text-xs text-muted-foreground">
          {isSaved() ? "Saved in this browser as you go." : "This browser doesn't let the page save. Your changes end with this page."}
        </p>
      </footer>
    </aside>
  );
}
