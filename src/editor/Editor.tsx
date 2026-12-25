// "Edit this site": a dock at the bottom for the whole page, and a bar next to whatever is
// picked. The page itself is what someone works on, so the editor says as little as possible.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Button, CopyButton, Segmented } from "@/components/lab/controls";
import { flood, middleOf, type Point } from "@/lib/flood";
import { startArranging } from "./arrange";
import { CssBox } from "./CssBox";
import {
  canRedo, canUndo, clearElement, compare, elementOf, getDesign, isEdited, isHidden, isPartEdited, isSaved, isTidy, isTouched,
  layer, partCss, partsHere, pour, redo, replace, reset, setCss, setStyle, subscribe, tidy, undo,
} from "./design";
import { Fields, Sliders, slidersOf, Themes } from "./fields";
import { Frame } from "./Frame";
import { checkup } from "./health";
import { Paint, Tool } from "./icons";
import { groupsFor, topics, type Topic } from "./look";
import { isMoving, nudge, startHands } from "./move";
import { parts, wholePage, type Part } from "./parts";
import { addressOf, alikeAddressOf, find, nameOf, partOf, stepFrom } from "./pick";
import { isPhone } from "./place";
import { surprise } from "./surprise";
import { isTyping, startTyping, stopTyping, typeableAt } from "./typing";

const isDragging = () => document.body.classList.contains("dragging") || isMoving();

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

/** Shows the page without the changes for as long as it is held */
function CompareTool({ disabled }: { disabled: boolean }) {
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
    <Tool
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

const pips = [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]];

function SurpriseTool({ onRoll }: { onRoll: (at: Point) => void }) {
  const [rolls, setRolls] = useState(0);
  return (
    <Tool
      label="Surprise me"
      onClick={({ currentTarget }) => {
        onRoll(middleOf(currentTarget));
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
    </Tool>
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

const topicNames: Record<Topic, string> = { colour: "Colours", text: "Text", shape: "Shape", space: "Space" };
const small = "!h-10 flex-1 !px-3 !text-[0.8125rem] disabled:pointer-events-none disabled:opacity-45";

/** What a button opens. Only one is open at a time */
type Open = Topic | "more" | "css" | "page-theme" | "page-more" | "page-css";

export function Editor({ onClose }: { onClose: () => void }) {
  const design = useSyncExternalStore(subscribe, getDesign);
  const [address, setAddress] = useState<string>();
  const [open, setOpen] = useState<Open>();
  const [all, setAll] = useState(false);
  const [news, setNews] = useState("");
  const dock = useRef<HTMLDivElement>(null);
  const changes = usePageChanges();
  const warnings = useCheckup(design, changes);
  const here = useMemo(partsHere, []);
  const edited = isEdited(design);
  // "Size of everything" changes the rem. The editor is made of rems, and this keeps its size
  const zoom = { zoom: 16 / (design.values["page.size-of-everything"] ?? 16) } as CSSProperties;

  // ─── What is picked ────────────────────────────────────────────────────────

  const element = address ? find(address) : undefined;
  const part = element ? parts.find(({ id }) => id === partOf(element).dataset.part) : undefined;
  const isPart = element?.hasAttribute("data-part") ?? false;
  const name = !element ? "" : isPart ? part!.name : nameOf(element);
  const alike = useMemo(() => {
    const found = element && !isPart ? alikeAddressOf(element) : undefined;
    return found && found !== address && document.querySelectorAll(found).length > 1 ? found : undefined;
  }, [element, isPart, address]);
  const addresses = [address!, ...(alike ? [alike] : [])];
  const groups = useMemo(() => (element ? groupsFor(element) : []), [element]);
  const shown = topics.filter((topic) => groups.some((group) => group.topic === topic) || (isPart && part && slidersOf(part, topic).length));
  const out = element && !isPart ? stepFrom(element, "out") : undefined;

  const pick = (next?: HTMLElement) => {
    const to = next && partOf(next) && parts.some(({ id }) => id === partOf(next).dataset.part) ? addressOf(next) : undefined;
    if (to !== now.current.address) setAll(false);
    setAddress(to);
    // The same kind of control stays open, so one after the other can get a new colour
    setOpen((open) => (to && topics.includes(open as Topic) ? open : undefined));
    if (next && isPhone()) next.scrollIntoView({ block: "nearest" });
  };
  const now = useRef({ element, address, pick, open });
  now.current = { element, address, pick, open };

  useEffect(() => {
    if (!element) return;
    element.classList.add("picked");
    // A finger moves it, unless it is so large that the page couldn't be scrolled any more
    const holdable = element.offsetHeight < innerHeight * 0.6 || element instanceof SVGElement;
    element.classList.toggle("holdable", holdable);
    return () => element.classList.remove("picked", "holdable");
  }, [element]);
  useEffect(() => {
    const others = all && alike ? [...document.querySelectorAll(alike)] : [];
    others.forEach((other) => other.classList.add("alike"));
    return () => others.forEach((other) => other.classList.remove("alike"));
  }, [all, alike]);

  useEffect(() => startHands(() => now.current.element, (next) => now.current.pick(next)), []);
  useEffect(startArranging, []);
  useEffect(() => {
    const type = (event: MouseEvent) => {
      const target = event.target as Element;
      const element = target.closest("[data-typing]") ? undefined : typeableAt(target);
      if (!element) return;
      event.preventDefault();
      now.current.pick(element);
      setOpen(undefined);
      startTyping(element, { x: event.clientX, y: event.clientY });
    };
    document.addEventListener("dblclick", type, true);
    return () => {
      document.removeEventListener("dblclick", type, true);
      stopTyping(true);
    };
  }, []);

  // ─── The keyboard ──────────────────────────────────────────────────────────

  const focusDock = () => dock.current?.focus({ preventScroll: true });
  useEffect(focusDock, []);

  const hide = () => address && setStyle(address, { display: isHidden(address) ? undefined : "none" });
  const hideNow = useRef(hide);
  hideNow.current = hide;

  // Runs before the Ctrl K menu hears the key, so Escape only closes the one on top
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const target = event.target as Element;
      if (isDragging() || isTyping() || document.querySelector<HTMLElement>("#hotkeypad")?.style.visibility === "visible") return;
      const { element, open, pick } = now.current;
      if (event.key === "Escape") {
        if (open) setOpen(undefined);
        else if (element) pick();
        else onClose();
        return;
      }
      if (target.closest?.("input[type=text], textarea")) return;
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && !event.altKey && (key === "z" || key === "y")) {
        event.preventDefault();
        if (key === "y" || event.shiftKey) redo();
        else undo();
        return;
      }
      if (!element || target.closest?.("[role=slider], [role=radiogroup], select, .grip")) return;
      if (key === "delete" || key === "backspace") {
        event.preventDefault();
        hideNow.current();
      } else if (nudge(event, element)) event.preventDefault();
    };
    document.addEventListener("keydown", press, true);
    return () => document.removeEventListener("keydown", press, true);
  }, [onClose]);

  // ─── What the buttons do ───────────────────────────────────────────────────

  const pourOn = (target: Part, theme: string | undefined, at: Point) => void flood(at, () => pour(target, theme));
  const roll = (at: Point) => {
    const { name, design, theme } = surprise(here);
    setNews(name);
    void flood(at, () => replace(design, theme));
  };
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(() => setNews(""), 2600);
    return () => clearTimeout(timer);
  }, [news]);
  // The button that was pressed is disabled now, so the focus needs a new place
  const clear = () => {
    if (isPart) reset(part);
    else clearElement(addresses);
    focusDock();
  };

  const tool = (what: Open, label: string, picture: Parameters<typeof Tool>[0]["icon"] | ReactNode) => (
    <Tool
      key={what}
      label={label}
      {...(typeof picture === "string" ? { icon: picture as "more" } : { children: picture })}
      aria-expanded={open === what}
      onClick={() => setOpen(open === what ? undefined : what)}
    />
  );
  const tray = (label: string, children: ReactNode, wide = false) => (
    <div role="group" aria-label={label} className={`tray ${wide ? "tray-wide" : ""}`}>
      <div className="grid gap-1.5" style={zoom}>
        {children}
      </div>
    </div>
  );
  const cssOf = (where: string, called: string, code: string) =>
    tray(
      `CSS for ${called}`,
      <>
        <CssBox key={where} address={where} name={called} source={design.css[where] ?? ""} onChange={(source) => setCss(where, source)} />
        {code && <CopyButton text={code} label="Copy the CSS so far" className={small} />}
      </>,
      true,
    );

  const topic = topics.find((topic) => topic === open);
  const message = warnings[0] ?? news;

  return (
    <aside id="editor" aria-label="Edit this site" className="editor font-sans text-foreground">
      {element && part && address && (
        <Frame element={element} name={name} onOut={out && (() => pick(out))} still={Boolean(open)}>
          <div className="tools" style={zoom}>
            {shown.map((topic) => tool(topic, topicNames[topic], topic === "colour" ? <Paint /> : topic))}
            <hr />
            <Tool icon="hide" label={isHidden(address) ? "Show again" : "Hide"} aria-pressed={isHidden(address)} onClick={hide} />
            {tool("more", "More", "more")}
          </div>
          {topic &&
            shown.includes(topic) &&
            tray(
              topicNames[topic],
              <>
                {isPart && topic === "colour" && <Themes part={part} own={design.themes[part.id]} onPour={pourOn} />}
                {isPart && <Sliders part={part} topic={topic} changes={changes} />}
                {groups.filter((group) => group.topic === topic).map((group) => (
                  <Fields key={`${address}${topic}`} group={group} element={element} one={address} alike={alike} all={all} changes={changes} />
                ))}
              </>,
            )}
          {open === "more" &&
            tray(
              "More",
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
                {design.places[address] && (
                  <div className="flex gap-1.5">
                    <Button className={small} onClick={() => layer(address, "front")}>
                      To front
                    </Button>
                    <Button className={small} onClick={() => layer(address, "back")}>
                      To back
                    </Button>
                  </div>
                )}
                <div className="flex gap-1.5">
                  <Button className={small} onClick={() => setOpen("css")}>
                    CSS
                  </Button>
                  <Button className={small} disabled={isPart ? !isPartEdited(part) : !isTouched(addresses)} onClick={clear}>
                    Reset
                  </Button>
                </div>
              </>,
            )}
          {open === "css" && cssOf(address, name, partCss(part))}
        </Frame>
      )}

      <div className="dock" ref={dock} tabIndex={-1}>
        {message ? (
          <div role="status" className="notice" key={message} style={zoom}>
            <span>{message}</span>
            {warnings[0] && (
              <button type="button" onClick={undo}>
                Undo
              </button>
            )}
          </div>
        ) : !isSaved() ? (
          <div role="status" className="notice" style={zoom}>
            This browser can't save. Your changes end with this page.
          </div>
        ) : (
          !edited && !element && !open && (
            <div className="notice" style={zoom}>
              {matchMedia("(hover: none)").matches ? "Tap something, then drag it." : "Drag anything. Double-click text to write."}
            </div>
          )
        )}
        {open === "page-theme" && tray("Theme", <Themes part={wholePage} onPour={pourOn} />)}
        {open === "page-more" &&
          tray(
            "The whole page",
            <>
              <Sliders part={wholePage} changes={changes} />
              <div className="flex gap-1.5">
                <Button className={small} onClick={() => setOpen("page-css")}>
                  CSS
                </Button>
                <Button className={small} disabled={isTidy(design)} onClick={tidy}>
                  Tidy up
                </Button>
                <Button className={small} disabled={!edited} onClick={() => (reset(), focusDock())}>
                  Start over
                </Button>
              </div>
            </>,
          )}
        {open === "page-css" && cssOf("main", "the whole page", "")}
        <div className="tools" role="toolbar" aria-label="Edit this site" style={zoom}>
          {/* For the keyboard. With a pointer the page itself is the list */}
          <select
            aria-label="Pick a part"
            value={(isPart && part?.id) || ""}
            onChange={({ target }) => {
              const next = elementOf(here.find(({ id }) => id === target.value)!);
              pick(next ?? undefined);
              next?.scrollIntoView({ block: "nearest" });
            }}
            className="part-list"
          >
            <option value="">Pick a part</option>
            {here.filter((part) => part !== wholePage).map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          {tool("page-theme", "Theme", <Paint />)}
          <SurpriseTool onRoll={roll} />
          <hr />
          <Tool icon="undo" label="Undo" disabled={!canUndo()} onClick={undo} />
          <Tool icon="redo" label="Redo" disabled={!canRedo()} onClick={redo} />
          <CompareTool disabled={!edited} />
          <hr />
          {tool("page-more", "The whole page", "more")}
          <Tool icon="done" label="Done" onClick={onClose} />
        </div>
      </div>
    </aside>
  );
}
