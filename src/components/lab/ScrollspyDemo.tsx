import { ScrollspyTOC } from "./ScrollspyTOC";
import { Showcase } from "./Showcase";

const source = () => import("./ScrollspyTOC.tsx?raw");

// The demo explains the component it runs on
const text = [
  {
    title: "It finds the headings",
    text: "The component looks for headings in the content you give it. If some come or go later, it looks again.",
    parts: [
      ["Ids for all of them", "A link needs something to point at. A heading without an id gets one, made from its own text."],
      ["Levels become a tree", "Every smaller heading belongs to the section above it. That is where the indents come from."],
    ],
  },
  {
    title: "It draws one line",
    text: "The line is a single SVG path that runs from heading to heading and bends with the indents.",
    parts: [
      ["The fill follows you", "The same path lies on top in another colour. A dash pattern shows only the part you have read."],
    ],
  },
  {
    title: "It knows where you are",
    text: "The current heading is the last one above an invisible mark near the top.",
    parts: [
      ["The end is special", "The last headings can never reach that mark, because the scrolling stops first. So the mark moves down as the end gets closer."],
      ["Less motion", "If your system asks for less motion, the fill and the scrolling go straight to their place."],
    ],
  },
] as const;

export default function ScrollspyDemo() {
  return (
    <Showcase
      title="Scrollspy"
      about={
        <>
          A table of contents that writes itself from the headings. Scroll the text and the line
          fills up.{" "}
          <span className="max-xl:hidden">
            It also runs next to{" "}
            <a href="/lab/particlefx#particlefx" className="text-foreground underline decoration-dotted underline-offset-4">
              my note on ParticleFX
            </a>
            .
          </span>
        </>
      }
      file="ScrollspyTOC.tsx"
      code={source}
    >
      <ScrollspyTOC
        contained
        headingSelectors={["h4", "h5"]}
        className="gap-6 px-5 pt-5 lg:h-[23rem] lg:gap-8 max-lg:[&>article]:h-56 [&>article]:scrollbar-none [&>article]:rounded-none [&>article]:[mask-image:linear-gradient(black_calc(100%-4rem),transparent)]"
      >
        <div className="pb-10 pr-3">
          {text.map(({ title, text, parts }) => (
            <div key={title}>
              <h4 className="mb-2 mt-0 text-lg font-semibold">{title}</h4>
              <p className="mb-6 text-sm leading-relaxed text-muted-foreground">{text}</p>
              {parts.map(([title, text]) => (
                <div key={title}>
                  <h5 className="mb-1.5 mt-0 text-sm font-semibold">{title}</h5>
                  <p className="mb-6 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
      </ScrollspyTOC>
    </Showcase>
  );
}
