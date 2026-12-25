// "Surprise me": a complete new look. It isn't random numbers, but one of a few characters that
// fits the whole page, in a random theme.
import { themes, type Theme } from "@/lib/themes";
import type { Design } from "./design";
import { parts, type Part } from "./parts";

interface Look {
  name: string;
  /** Values by the id of a control. Every part that has the control gets it, within its limits */
  values: Record<string, number>;
}

const looks: Look[] = [
  {
    name: "Sharp",
    values: { corners: 0, heading: 48, fill: 90, padding: 24, "space-between-cards": 4, "space-between-sections": 72 },
  },
  {
    name: "Soft",
    values: { corners: 32, heading: 34, fill: 70, padding: 28, "space-between-cards": 20, "space-between-skills": 10 },
  },
  {
    name: "Crooked",
    values: { corners: 6, heading: 42, tilt: 2, "space-between-cards": 28, "space-between-sections": 80, lift: 18 },
  },
  {
    name: "Airy",
    values: { corners: 16, heading: 56, fill: 25, padding: 34, "space-between-cards": 36, "space-between-sections": 112, "space-between-skills": 18 },
  },
  {
    name: "Snug",
    values: { corners: 10, heading: 24, padding: 14, "space-between-cards": 6, "space-between-sections": 40, "space-between-skills": 6, "size-of-everything": 15 },
  },
];

/** Large enough to carry a theme of their own */
const canStandOut = ["hero", "projects", "skills", "contact", "particles", "slider"];

const oneOf = <T>(list: T[], not?: T) => {
  const rest = list.filter((item) => item !== not);
  return rest[Math.floor(Math.random() * rest.length)];
};
const chance = (share: number) => Math.random() < share;

/** Every look comes by once before one comes back */
let left: Look[] = [];

/** `here` are the parts of this page, so what stands out can be seen */
export function surprise(here: Part[]): { name: string; design: Pick<Design, "values" | "themes">; theme: string } {
  if (!left.length) left = [...looks];
  const look = oneOf(left);
  left = left.filter((other) => other !== look);
  const theme = oneOf(themes, themes.find(({ value }) => value === document.body.dataset.theme)) as Theme;
  const values: Design["values"] = {};
  for (const part of parts)
    for (const { id, min, max } of part.controls) {
      if (!(id in look.values)) continue;
      // Crooked means that things lean to different sides
      const value = id === "tilt" && chance(0.5) ? -look.values[id] : look.values[id];
      values[`${part.id}.${id}`] = Math.min(max, Math.max(min, value));
    }

  const special = chance(0.6) && oneOf(here.filter(({ id }) => canStandOut.includes(id)));
  return {
    name: `${look.name}, in ${theme.name}`,
    design: { values, themes: special ? { [special.id]: oneOf(themes, theme).value } : {} },
    theme: theme.value,
  };
}
