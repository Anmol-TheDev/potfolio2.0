// The parts of the panel that change a single element
import { Segmented } from "@/components/lab/controls";
import { StagedSlider } from "@/components/lab/StagedSlider";
import { rgba } from "./health";
import type { ColourField, Get, Group } from "./look";

const boxed = "rounded-md border border-foreground/10 bg-foreground/[0.04] px-3.5 py-3";

/** These follow the theme, also when it changes later */
const themeColours = [
  { name: "Text colour of the theme", value: "rgb(var(--color-text-base))" },
  { name: "Quiet text", value: "rgb(var(--color-text-muted))" },
  { name: "Accent", value: "rgb(var(--color))" },
  { name: "Card", value: "rgb(var(--color-button-muted))" },
  { name: "Page", value: "rgb(var(--color-fill))" },
];

const hex = (colour: string) => `#${rgba(colour).slice(0, 3).map((value) => value.toString(16).padStart(2, "0")).join("")}`;

function Colour({ field, own, original, onChange }: { field: ColourField; own?: string; original: string; onChange: (value?: string) => void }) {
  return (
    <div className={`${boxed} flex items-center gap-2`} role="group" aria-label={field.label}>
      <span className="flex-1 text-[0.8125rem] text-muted-foreground">{field.label}</span>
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
      <label className="swatch swatch-any" title="Any colour" style={{ "--any": own ?? original } as React.CSSProperties} data-on={own && !themeColours.some(({ value }) => value === own) ? "" : undefined}>
        <input
          type="color"
          aria-label={`${field.label}: any colour`}
          value={hex(own?.startsWith("#") ? own : original)}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </div>
  );
}

const sides = [
  { value: "left" as const, label: "Left" },
  { value: "center" as const, label: "Middle" },
  { value: "right" as const, label: "Right" },
];

interface GroupProps {
  group: Group;
  /** What the visitor set, and what the element had before */
  own: Record<string, string>;
  original: Get;
  onChange: (group: Group, id: string, css: Record<string, string | undefined>) => void;
}

export function Fields({ group, own, original, onChange }: GroupProps) {
  const now: Get = (property) => own[property] ?? original(property);
  const align = now("text-align");
  return (
    <details open={group.name !== "Place"} className="element-group">
      <summary>{group.name}</summary>
      <div className="grid gap-1.5">
        {group.colours.map((field) => (
          <Colour
            key={field.id}
            field={field}
            own={own[field.property]}
            original={original(field.property)}
            onChange={(value) => onChange(group, field.id, { [field.property]: value })}
          />
        ))}
        {group.fields.map((field) => (
          <StagedSlider
            key={field.id}
            stacked
            config={{ ...field, defaultVal: field.read(original) }}
            value={field.read(now)}
            onChange={(value) => onChange(group, field.id, field.css(value, now))}
          />
        ))}
        {group.align && (
          <Segmented
            label="Alignment"
            options={sides}
            value={align === "center" || align === "right" ? align : "left"}
            onChange={(value) => onChange(group, "align", { "text-align": value })}
          />
        )}
      </div>
    </details>
  );
}
