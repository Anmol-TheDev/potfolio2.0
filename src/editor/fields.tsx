// The controls that a button in the bar opens
import { useMemo, useSyncExternalStore } from "react";
import { Button, Segmented } from "@/components/lab/controls";
import { StagedSlider } from "@/components/lab/StagedSlider";
import { middleOf, type Point } from "@/lib/flood";
import { currentTheme, themes } from "@/lib/themes";
import { change, getDesign, originals, originalStyle, setStyle, subscribe } from "./design";
import { needsBlock, topicOf, type ColourField, type Get, type Group, type Topic } from "./look";
import { lay } from "./move";
import { wholePage, type Part } from "./parts";
import { isPhone, layoutNow, lying } from "./place";
import { startPouring } from "./pour";
import { canType, startTyping } from "./typing";

// ─── Colours ─────────────────────────────────────────────────────────────────

/** These follow the theme, also when it changes later */
const themeColours = [
  { name: "Text", value: "rgb(var(--color-text-base))" },
  { name: "Quiet text", value: "rgb(var(--color-text-muted))" },
  { name: "Accent", value: "rgb(var(--color))" },
  { name: "Card", value: "rgb(var(--color-button-muted))" },
  { name: "Page", value: "rgb(var(--color-fill))" },
];

function Colour({ field, own, onChange }: { field: ColourField; own?: string; onChange: (value?: string) => void }) {
  return (
    <div className="control-row" role="group" aria-label={field.label}>
      <span className="flex-1">{field.label}</span>
      {themeColours.map(({ name, value }) => (
        <button
          key={value}
          type="button"
          aria-label={name}
          title={name}
          aria-pressed={own === value}
          // A second click takes it off again
          onClick={() => onChange(own === value ? undefined : value)}
          className="swatch"
          style={{ background: value }}
        />
      ))}
    </div>
  );
}

/** The themes as pots of paint: drag one onto the page, or click it for the whole page or the part */
export function Themes({ part, own, onPour }: { part: Part; own?: string; onPour: (part: Part, theme: string | undefined, at: Point) => void }) {
  const page = part === wholePage;
  const picked = page ? currentTheme() : own;
  return (
    <div role="group" aria-label="Theme" className="pots !flex-nowrap justify-between !gap-0 p-1.5">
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
  );
}

// ─── The controls of an element ──────────────────────────────────────────────

const sides = [
  { value: "left" as const, label: "Left" },
  { value: "center" as const, label: "Middle" },
  { value: "right" as const, label: "Right" },
];

interface FieldsProps {
  group: Group;
  element: HTMLElement;
  /** The address of the element, and the one of everything like it if there is more */
  one: string;
  alike?: string;
  /** Change all of them */
  all: boolean;
  /** Stands for the page itself, which can change under an open control */
  changes: unknown;
}

export function Fields({ group, element, one, alike, all, changes }: FieldsProps) {
  const design = useSyncExternalStore(subscribe, getDesign);
  const address = all && alike ? alike : one;
  const original = useMemo(() => {
    const names = ["display", "text-align", "font-size", ...group.colours.map(({ property }) => property), ...group.fields.flatMap((field) => Object.keys(field.css(field.min, () => "")))];
    return originalStyle(one, alike ? [one, alike] : [one], names);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see `changes`
  }, [one, alike, group, changes]);

  // What is set for one goes before what is set for all, like on the page
  const spot = design.places[one]?.[layoutNow()];
  const own: Record<string, string> = { ...(alike && design.styles[alike]), ...(!all && { ...design.styles[one], ...(spot && lying(spot)) }) };
  const before: Get = (property) => original[property] ?? "";
  const now: Get = (property) => own[property] ?? before(property);
  const align = now("text-align");
  const set = (id: string, css: Record<string, string | undefined>) => {
    // Something larger or turned needs room, which only a place gives it
    if (address === one && id === "scale") return lay(element, { scale: parseFloat(css.scale!) }, id);
    if (address === one && id === "turn") return lay(element, { turn: parseFloat(css.rotate!) }, id);
    setStyle(address, needsBlock(group) && original.display === "inline" ? { ...css, display: "inline-block" } : css, id);
  };

  return (
    <>
      {group.topic === "text" && canType(element) && (
        <Button className="!h-10" onClick={() => startTyping(element)}>
          Write
        </Button>
      )}
      {group.align && (
        <Segmented
          label="Alignment"
          options={sides}
          value={align === "center" || align === "right" ? align : "left"}
          onChange={(value) => set("align", { "text-align": value })}
        />
      )}
      {group.colours.map((field) => (
        <Colour
          key={field.id}
          field={field}
          own={own[field.property]}
          onChange={(value) => set(field.id, { [field.property]: value })}
        />
      ))}
      {group.fields.map((field) => (
        <StagedSlider
          key={field.id}
          stacked
          config={{ ...field, defaultVal: field.read(before) }}
          value={field.read(now)}
          onChange={(value) => set(field.id, field.css(value, now))}
        />
      ))}
    </>
  );
}

// ─── The sliders of a part ───────────────────────────────────────────────────

export const slidersOf = (part: Part, topic?: Topic) =>
  part.controls.filter((control) => !control.whole && !(control.wide && isPhone()) && (!topic || topicOf(control) === topic));

export function Sliders({ part, topic, changes }: { part: Part; topic?: Topic; changes: unknown }) {
  const design = useSyncExternalStore(subscribe, getDesign);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- see `changes`
  const before = useMemo(() => originals(part), [part, changes]);
  return slidersOf(part, topic).map((control) => (
    <StagedSlider
      key={`${part.id}.${control.id}`}
      stacked
      config={{ ...control, defaultVal: before[control.id] }}
      value={design.values[`${part.id}.${control.id}`] ?? before[control.id]}
      onChange={(value) => change(part, control, value)}
    />
  ));
}
