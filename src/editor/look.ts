// What can be changed about any element, depending on what it is, in the groups that the bar has
// a button for. The parts have sliders of their own in parts.ts, which go into the same groups.
import type { SliderConfig } from "@/components/lab/StagedSlider";
import type { Control } from "./parts";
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
export const topics = ["colour", "text", "shape", "space"] as const;
export type Topic = (typeof topics)[number];
export interface Group {
  topic: Topic;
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

const lineHeight = (get: Get) => {
  const height = get("line-height");
  const number = parseFloat(height) || 1.2;
  return height.endsWith("px") ? number / parseFloat(get("font-size")) : number;
};

const letters: Field[] = [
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
];

const box: Field[] = [
  px("corners", "Corners", "border-radius", [0, 72, 19]),
  px("border", "Border", "border-width", [0, 10, 11], { "border-style": "solid" }),
  {
    id: "shadow", label: "Shadow", min: 0, max: 60, stages: 13, unit: " px",
    css: (value) => ({ "box-shadow": value ? `0px ${Math.round(value / 3)}px ${value}px rgb(0 0 0 / 0.45)` : "none" }),
    read: (get) => parseFloat(get("box-shadow").match(/-?[\d.]+px/g)?.[2] ?? "") || 0,
  },
];

/** The same as with the handles, for the keyboard */
const lying: Field[] = [
  {
    id: "scale", label: "Scale", min: 30, max: 300, stages: 28, unit: "%",
    css: (value) => ({ scale: String(value / 100) }),
    read: (get) => Math.round((parseFloat(get("scale")) || 1) * 100),
  },
  {
    id: "turn", label: "Turn", min: -180, max: 180, stages: 73, unit: "°",
    css: (value) => ({ rotate: `${value}deg` }),
    read: (get) => Math.round(parseFloat(get("rotate")) || 0),
  },
];

const opacity: Field = {
  // Something that can't be seen can't be found again. There is a button to hide things
  id: "opacity", label: "Opacity", min: 10, max: 100, stages: 10, unit: "%",
  css: (value) => ({ opacity: String(value / 100) }),
  read: (get) => Math.round((parseFloat(get("opacity")) || 0) * 100),
};

const ink = { id: "color", label: "Colour", property: "color" };
const back = { id: "background", label: "Background", property: "background-color" };
const edge = { id: "border-colour", label: "Border", property: "border-color" };

export function groupsFor(element: Element): Group[] {
  const isPart = element.hasAttribute("data-part");
  if (element.localName === "svg")
    return [
      { topic: "colour", colours: [ink], fields: [opacity] },
      { topic: "shape", colours: [], fields: lying },
    ];
  // Parts have their own sliders for the rest
  if (isPart)
    return [
      { topic: "colour", colours: [back], fields: [] },
      { topic: "shape", colours: [], fields: lying },
    ];
  const words = textNodesOf(element).length > 0 || element.hasAttribute("data-text");
  const groups: Group[] = [
    { topic: "colour", colours: words ? [ink, back, edge] : [back, edge], fields: [opacity] },
    { topic: "shape", colours: [], fields: [...box, ...lying] },
    {
      topic: "space",
      colours: [],
      fields: [
        px("padding", "Padding", "padding", [0, 72, 19]),
        ...(/flex|grid/.test(getComputedStyle(element).display) ? [px("gap", "Gap", "gap", [0, 64, 17])] : []),
      ],
    },
  ];
  if (words) groups.splice(1, 0, { topic: "text", colours: [], align: true, fields: letters });
  return groups;
}

/** Inline elements ignore some of these properties */
export const needsBlock = ({ topic }: Group) => topic === "shape" || topic === "space";

/** Which button the slider of a part belongs to */
export const topicOf = ({ id }: Control): Topic =>
  id === "fill" ? "colour"
  : ["corners", "border", "tilt", "lift", "icons"].includes(id) ? "shape"
  : ["heading", "text", "name", "job-titles", "degree", "email", "line-height"].includes(id) ? "text"
  : "space";
