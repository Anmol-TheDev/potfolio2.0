// Everything that can be edited, and who made it. An element with data-part="projects" in the
// page belongs to the entry "projects" here. To make something new editable, add both.
import type { SliderConfig } from "@/components/lab/StagedSlider";
import { accent, hueOf, themeColour } from "./colour";

export interface Control extends Omit<SliderConfig, "defaultVal"> {
  id: string;
  /** What the CSS rule applies to. Ids keep it stronger than the Tailwind classes */
  selector: string;
  css: (value: number) => Record<string, string>;
  /** Finds the value on the page as it is */
  read: (style: CSSStyleDeclaration) => number;
  /** Only makes sense next to the left column, so phones don't get it */
  wide?: boolean;
}

export interface Part {
  id: string;
  name: string;
  by?: "me" | "others";
  /** What else someone can do with it, besides the sliders */
  hint?: string;
  credit?: { text: string; link?: { name: string; href: string } }[];
  controls: Control[];
}

// ─── Kinds of controls ───────────────────────────────────────────────────────

type Range = [min: number, max: number, stages: number];
type Extra = Partial<Pick<Control, "id" | "wide" | "read" | "css">>;

const slug = (label: string) => label.toLowerCase().replace(/\W+/g, "-");

/** A slider for one property in pixels. Most controls are one */
const px = (label: string, selector: string, property: string, [min, max, stages]: Range, extra: Extra = {}): Control => ({
  id: slug(label),
  label,
  selector,
  min,
  max,
  stages,
  unit: " px",
  css: (value) => ({ [property]: `${value}px` }),
  read: (style) => Math.round(parseFloat(style.getPropertyValue(property)) || 0),
  ...extra,
});

const corners = (selector: string, max = 48) => px("Corners", selector, "border-radius", [0, max, 13]);

const heading = (id: string) => px("Heading", `#${id} > h2`, "font-size", [18, 66, 13]);

/** How strong the background of a card is */
const fill = (selector: string): Control => ({
  id: "fill",
  label: "Fill",
  selector,
  min: 0,
  max: 100,
  stages: 11,
  unit: "%",
  css: (value) => ({ "background-color": `rgba(var(--color-button-muted), ${value / 100})` }),
  read: ({ backgroundColor }) => Math.round(Number(backgroundColor.match(/^rgba.*, ([\d.]+)\)$/)?.[1] ?? 1) * 100),
});

const tilt = (selector: string, max: number): Control => ({
  id: "tilt",
  label: "Tilt",
  selector,
  min: -max,
  max,
  stages: 13,
  unit: "°",
  css: (value) => ({ rotate: `${value}deg` }),
  read: ({ rotate }) => parseFloat(rotate) || 0,
});

const exhibit = (id: string, name: string, about: Pick<Part, "by" | "credit"> = { by: "me" }): Part => {
  const box = `main .exhibit[data-part="${id}"]`;
  return {
    id,
    name,
    ...about,
    controls: [corners(box), px("Border", box, "border-width", [0, 8, 9]), tilt(box, 6)],
  };
};

// ─── The parts ───────────────────────────────────────────────────────────────

const cards = "#projects article";

/** Always there, also when nothing on the page is picked */
export const wholePage: Part = {
  id: "page",
  name: "Whole page",
  hint: "This is the real page. Drag a colour onto any part of it, or click a part to change it. Click again to pick anything inside it, and double-click text to type.",
  credit: [
    { text: "The cursor is by", link: { name: "Pavel Laptev", href: "https://github.com/PavelLaptev/context-cursor" } },
    { text: "The plants are after", link: { name: "Anthony Fu", href: "https://github.com/antfu/antfu.me" } },
  ],
  controls: [
    {
      id: "accent",
      label: "Accent colour",
      selector: ":root body[data-theme]",
      min: 0,
      max: 345,
      stages: 24,
      unit: "°",
      css: (hue) => {
        const background = themeColour("--color-fill");
        const colour = accent(hue, background).join(", ");
        return {
          "--color": colour,
          "--color-button-accent": colour,
          "--color-text-inverted": background.join(", "),
        };
      },
      read: (style) => hueOf(themeColour("--color", style)),
    },
    px("Size of everything", ":root", "font-size", [12, 20, 9]),
    px("Space between sections", "#content > * + *", "margin-top", [16, 144, 9]),
    px("Space between columns", "main.relative", "column-gap", [16, 112, 13], { wide: true }),
  ],
};

export const parts: Part[] = [
  wholePage,
  {
    id: "hero",
    name: "Profile card",
    by: "me",
    credit: [{ text: "The portrait is drawn by ParticleFX,", link: { name: "my npm library", href: "/lab/particlefx#particlefx" } }],
    controls: [
      // The dots have a box of their own, which cuts them off at the corners
      corners("#about, #about .dots", 72),
      px("Padding", "#about", "padding", [8, 40, 9]),
      px("Name", "#about h1", "font-size", [20, 52, 9]),
    ],
  },
  {
    id: "links",
    name: "Social links",
    controls: [
      corners(".side-column .social-links", 80),
      px("Icons", ".side-column .social-links svg", "width", [16, 48, 9], {
        css: (value) => ({ width: `${value}px`, height: `${value}px` }),
      }),
      tilt(".side-column .social-links", 18),
    ],
  },
  {
    id: "menu",
    name: "Ctrl K menu",
    by: "others",
    credit: [
      { text: "The menu is", link: { name: "hotkeypad by jesubohr", href: "https://github.com/jesubohr/hotkeypad" } },
      { text: "Its setup is by", link: { name: "midudev", href: "https://github.com/midudev/minimalist-portfolio-json" } },
    ],
    controls: [corners(".side-column .footer-button", 80), tilt(".side-column .footer-button", 18)],
  },
  {
    id: "summary",
    name: "About",
    controls: [
      heading("summary"),
      px("Text", "#summary p", "font-size", [11, 21, 11]),
      px("Line height", "#summary p", "line-height", [16, 40, 13]),
    ],
  },
  {
    id: "experience",
    name: "Experience",
    controls: [
      heading("experience"),
      px("Job titles", "#experience h3 span", "font-size", [14, 32, 10]),
      px("Text", "#experience h4, #experience li li", "font-size", [11, 21, 11]),
      px("Space between jobs", "#experience .timeline-line", "padding-bottom", [0, 96, 13]),
    ],
  },
  {
    id: "projects",
    name: "Projects",
    hint: "Drag a card to move it.",
    controls: [
      {
        id: "columns",
        label: "Columns",
        selector: "#projects > div",
        min: 1,
        max: 3,
        stages: 3,
        unit: "",
        wide: true,
        css: (value) => ({ "grid-template-columns": `repeat(${value}, minmax(0, 1fr))` }),
        read: ({ gridTemplateColumns }) => gridTemplateColumns.split(" ").length,
      },
      corners(cards),
      px("Space between cards", "#projects > div", "gap", [0, 48, 13]),
      px("Padding", cards, "padding", [8, 48, 11]),
      fill(cards),
      tilt(cards, 6),
      {
        id: "lift",
        label: "Lift on hover",
        selector: `${cards}:hover`,
        min: 0,
        max: 24,
        stages: 9,
        unit: " px",
        // On top of the lift the card already has
        css: (value) => ({ translate: `0 ${-value}px` }),
        read: () => 0,
      },
      heading("projects"),
    ],
  },
  {
    id: "skills",
    name: "Skills",
    hint: "Drag a skill to move it within its row.",
    controls: [
      heading("skills"),
      corners("#skills li", 24),
      px("Text", "#skills li", "font-size", [11, 23, 13]),
      px("Space between skills", "#skills ul", "gap", [0, 32, 9]),
    ],
  },
  {
    id: "education",
    name: "Education",
    controls: [heading("education"), px("Degree", "#education h3", "font-size", [14, 32, 10])],
  },
  {
    id: "contact",
    name: "Contact",
    controls: [
      heading("contact"),
      corners("#contact .spotlight"),
      px("Padding", "#contact .spotlight", "padding", [8, 72, 9]),
      fill("#contact .spotlight"),
      px("Email", "#contact .email", "font-size", [14, 38, 9]),
    ],
  },
  {
    id: "tabs",
    name: "Tabs",
    controls: [px("Text", '#content [data-part="tabs"] a', "font-size", [14, 44, 16]), px("Space between tabs", '#content [data-part="tabs"]', "gap", [8, 72, 9])],
  },
  {
    id: "intro",
    name: "Introduction",
    controls: [
      px("Heading", '#content [data-part="intro"] h2', "font-size", [18, 66, 13]),
      px("Text", '#content [data-part="intro"] p', "font-size", [11, 23, 13]),
    ],
  },
  exhibit("particles", "ParticleFX", {
    by: "me",
    credit: [{ text: "Published as", link: { name: "package-particlefx", href: "https://www.npmjs.com/package/package-particlefx" } }],
  }),
  exhibit("slider", "Staged slider", { by: "me", credit: [{ text: "The sliders in this panel are the same component." }] }),
  exhibit("scrollspy", "Scrollspy"),
  exhibit("plants", "Plants", {
    by: "others",
    credit: [{ text: "After ArtPlum.vue by", link: { name: "Anthony Fu", href: "https://github.com/antfu/antfu.me" } }],
  }),
  {
    id: "note",
    name: "Note",
    by: "me",
    controls: [
      px("Text", "main .note[data-part] :is(p, li)", "font-size", [13, 25, 13]),
      px("Line height", "main .note[data-part] :is(p, li)", "line-height", [18, 46, 15]),
      px("Width", "main .note[data-part]", "max-width", [320, 800, 13], { wide: true }),
    ],
  },
];
