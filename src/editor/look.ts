// What can be changed about any element, depending on what it is. The parts have sliders that
// were made for them in parts.ts, these are for everything inside.
import type { SliderConfig } from "@/components/lab/StagedSlider";
import { textNodesOf } from "./pick";

/** Gives the value of a CSS property, such as "12px" */
export type Get = (property: string) => string;

export interface Field extends Omit<SliderConfig, "defaultVal"> {
  id: string;
  css: (value: number, get: Get) => Record<string, string>;
  read: (get: Get) => number;
}
export interface ColourField {
  id: string;
  label: string;
  property: string;
}
export interface Group {
  name: string;
  colours: ColourField[];
  align?: boolean;
  fields: Field[];
}

type Range = [min: number, max: number, stages: number];

const px = (id: string, label: string, property: string, [min, max, stages]: Range, extra?: Record<string, string>): Field => ({
  id, label, min, max, stages,
  unit: " px",
  css: (value) => ({ [property]: `${value}px`, ...extra }),
  read: (get) => Math.round(parseFloat(get(property)) || 0),
});

const shift = (get: Get) => get("translate").split(" ").map((value) => parseFloat(value) || 0);

const lineHeight = (get: Get) => {
  const height = get("line-height");
  const number = parseFloat(height) || 1.2;
  return height.endsWith("px") ? number / parseFloat(get("font-size")) : number;
};

const text: Group = {
  name: "Text",
  colours: [{ id: "color", label: "Text colour", property: "color" }],
  align: true,
  fields: [
    {
      ...px("size", "Text size", "font-size", [8, 80, 37]),
      // The lines grow with the letters, or they would run into each other
      css: (value, get) => ({ "font-size": `${value}px`, "line-height": (lineHeight(get) || 1.2).toFixed(2) }),
    },
    {
      id: "weight", label: "Weight", min: 300, max: 900, stages: 7, unit: "",
      css: (value) => ({ "font-weight": String(value) }),
      read: (get) => parseFloat(get("font-weight")) || 400,
    },
    {
      id: "line", label: "Line height", min: 90, max: 250, stages: 17, unit: "%",
      css: (value) => ({ "line-height": String(value / 100) }),
      read: (get) => Math.round(lineHeight(get) * 100),
    },
    px("tracking", "Letter spacing", "letter-spacing", [-2, 12, 15]),
  ],
};

const icon: Group = {
  name: "Icon",
  colours: [{ id: "color", label: "Colour", property: "color" }],
  fields: [
    {
      ...px("icon", "Size", "width", [8, 96, 23]),
      css: (value) => ({ width: `${value}px`, height: `${value}px` }),
    },
  ],
};

const box: Group = {
  name: "Box",
  colours: [
    { id: "background", label: "Background", property: "background-color" },
    { id: "border-colour", label: "Border colour", property: "border-color" },
  ],
  fields: [
    px("padding", "Padding", "padding", [0, 72, 19]),
    px("corners", "Corners", "border-radius", [0, 72, 19]),
    px("border", "Border", "border-width", [0, 10, 11], { "border-style": "solid" }),
    {
      id: "shadow", label: "Shadow", min: 0, max: 60, stages: 13, unit: " px",
      css: (value) => ({ "box-shadow": value ? `0px ${Math.round(value / 3)}px ${value}px rgb(0 0 0 / 0.45)` : "none" }),
      read: (get) => parseFloat(get("box-shadow").match(/-?[\d.]+px/g)?.[2] ?? "") || 0,
    },
  ],
};

const place: Group = {
  name: "Place",
  colours: [],
  fields: [
    {
      id: "x", label: "Left and right", min: -200, max: 200, stages: 41, unit: " px",
      css: (value, get) => ({ translate: `${value}px ${shift(get)[1] ?? 0}px` }),
      read: (get) => shift(get)[0] ?? 0,
    },
    {
      id: "y", label: "Up and down", min: -200, max: 200, stages: 41, unit: " px",
      css: (value, get) => ({ translate: `${shift(get)[0] ?? 0}px ${value}px` }),
      read: (get) => shift(get)[1] ?? 0,
    },
    {
      id: "scale", label: "Scale", min: 40, max: 240, stages: 21, unit: "%",
      css: (value) => ({ scale: String(value / 100) }),
      read: (get) => Math.round((parseFloat(get("scale")) || 1) * 100),
    },
    {
      id: "turn", label: "Turn", min: -45, max: 45, stages: 31, unit: "°",
      css: (value) => ({ rotate: `${value}deg` }),
      read: (get) => parseFloat(get("rotate")) || 0,
    },
    {
      // Something that can't be seen can't be found again. There is a button to hide things
      id: "opacity", label: "Opacity", min: 10, max: 100, stages: 10, unit: "%",
      css: (value) => ({ opacity: String(value / 100) }),
      read: (get) => Math.round((parseFloat(get("opacity")) || 0) * 100),
    },
  ],
};

export function groupsFor(element: Element): Group[] {
  if (element.localName === "svg") return [icon, place];
  const words = textNodesOf(element).length || element.hasAttribute("data-text");
  return words ? [text, box, place] : [box, place];
}

/** Inline elements ignore some of these properties */
export const needsBlock = (group: Group) => group === place || group === box;
