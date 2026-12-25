import { useEffect, useRef, useState } from "react";
import type { ParticleCanvasOptions } from "package-particlefx";
import { themeColour } from "@/editor/colour";
import { drawWithDots, reducedMotion } from "@/scripts/particles";
import { Button, LinkButton, Row, Segmented } from "./controls";
import { Showcase } from "./Showcase";
import { StagedSlider, type SliderConfig } from "./StagedSlider";
import { useShown } from "./useShown";

const LONGEST = 12;
/** Making the dots takes a moment. So it happens this many milliseconds after the page is ready,
 *  and not while the row opens */
const PREPARE = 1500;

const gapConfig: SliderConfig = { label: "Space between dots", min: 4, max: 10, defaultVal: 5, unit: " px", stages: 7 };
const pushConfig: SliderConfig = { label: "Pointer push", min: 10, max: 90, defaultVal: 50, unit: "", stages: 9 };

const glyph = (shape: React.ReactNode) => (
  <svg viewBox="0 0 10 10" className="size-2.5" fill="currentColor" aria-hidden="true">{shape}</svg>
);
const shapes = [
  { value: "circle" as const, label: "Circle", icon: glyph(<circle cx="5" cy="5" r="5" />) },
  { value: "square" as const, label: "Square", icon: glyph(<path d="M0.5 0.5h9v9h-9z" />) },
  { value: "triangle" as const, label: "Triangle", icon: glyph(<path d="M5 0.5 10 9.5H0z" />) },
];
type Shape = (typeof shapes)[number]["value"];

/** From the theme's colour to halfway its text colour */
function themeColours(stage: HTMLElement) {
  const style = getComputedStyle(stage);
  const [hue, text] = [themeColour("--color", style), themeColour("--foreground", style)];
  return [hue, hue.map((value, i) => Math.round((value + text[i]) / 2))].map((rgb) => `rgb(${rgb.join(", ")})`);
}

/** The word as an image, as large as the stage allows */
function letters(stage: HTMLElement, word: string) {
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d")!;
  const width = (canvas.width = Math.round(stage.clientWidth * 1.5));
  const height = (canvas.height = Math.round(stage.clientHeight * 1.5));
  const text = word.trim() || "hello";
  const font = (size: number) => `800 ${size}px Inter, Arial, sans-serif`;

  const size = height * 0.66;
  pen.font = font(size);
  pen.font = font(size * Math.min(1, (width * 0.84) / pen.measureText(text).width));
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const colour = pen.createLinearGradient(width * 0.12, 0, width * 0.88, 0);
  const [from, to] = themeColours(stage);
  colour.addColorStop(0, from);
  colour.addColorStop(1, to);
  pen.fillStyle = colour;
  pen.fillText(text, width / 2, height / 2);
  return { imageSrc: canvas.toDataURL(), width, height };
}

export default function ParticlePlayground() {
  const [word, setWord] = useState("hello");
  const [shape, setShape] = useState<Shape>("circle");
  const [gap, setGap] = useState(gapConfig.defaultVal);
  const [push, setPush] = useState(pushConfig.defaultVal);
  const [dots, setDots] = useState(0);

  const stage = useRef<HTMLDivElement>(null);
  const drawing = useRef<ReturnType<typeof drawWithDots>>(null);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latestWord = useRef(word);
  const drawnWidth = useRef(0);

  const redraw = async (options: ParticleCanvasOptions) => {
    if (!drawing.current) return;
    const { fx, update } = await drawing.current;
    await update(options);
    setDots(fx.getParticleCount());
  };

  const draw = () => {
    const box = stage.current!;
    // Some browsers only know the size once the row is open
    if (drawing.current || !box.clientWidth) return;
    drawnWidth.current = box.clientWidth;
    drawing.current = drawWithDots(box, {
      ...letters(box, latestWord.current),
      particleGap: gapConfig.defaultVal,
      mouseForce: pushConfig.defaultVal,
    });
    drawing.current.then(({ fx }) => setDots(fx.getParticleCount()));
  };

  // Every time someone opens the row, the word flies together
  useShown(stage, () => {
    if (!drawing.current) draw();
    else if (!reducedMotion) drawing.current.then(({ scatter }) => scatter());
  });

  useEffect(() => {
    const box = stage.current!;
    const prepare = setTimeout(draw, PREPARE);

    const resized = new ResizeObserver(() => {
      if (!drawing.current || !box.clientWidth || box.clientWidth === drawnWidth.current) return;
      drawnWidth.current = box.clientWidth;
      redraw(letters(box, latestWord.current));
    });
    resized.observe(box);

    // The word changes colour with the theme, and with the accent from the editor's stylesheet
    let colours = themeColours(box).join();
    let wait: ReturnType<typeof setTimeout>;
    const recoloured = new MutationObserver(() => {
      clearTimeout(wait);
      wait = setTimeout(() => {
        const now = themeColours(box).join();
        if (now === colours || !box.clientWidth) return;
        colours = now;
        redraw({ imageSrc: letters(box, latestWord.current).imageSrc });
      }, 120);
    });
    recoloured.observe(document.documentElement, { attributeFilter: ["class"] });
    // Of the page, or of this part of it
    recoloured.observe(document.body, { attributeFilter: ["data-theme"], subtree: true });
    recoloured.observe(document.head, { childList: true, subtree: true });

    return () => {
      clearTimeout(prepare);
      clearTimeout(wait);
      recoloured.disconnect();
      resized.disconnect();
      drawing.current?.then(({ fx }) => fx.destroy());
    };
  }, []);

  const type = (text: string) => {
    setWord(text);
    latestWord.current = text;
    clearTimeout(typing.current);
    typing.current = setTimeout(() => redraw({ imageSrc: letters(stage.current!, text).imageSrc }), 250);
  };

  const code = `// npm install package-particlefx
import { createParticleCanvas } from "package-particlefx";

createParticleCanvas(document.querySelector("#logo"), {
  imageSrc: "/logo.png",
  width: 720,
  height: 300,
  particleShape: "${shape}",
  particleGap: ${gap},
  mouseForce: ${push},
});`;

  return (
    <Showcase
      title="ParticleFX"
      about="My npm library. Move over the word or click it. The code follows the controls."
      file="your-page.js"
      code={code}
      readout={dots ? `${dots.toLocaleString("en")} dots` : undefined}
      controls={
        <>
          <Row label="Your word" htmlFor="particle-word" value={`${word.length}/${LONGEST}`}>
            <input
              id="particle-word"
              type="text"
              value={word}
              maxLength={LONGEST}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => type(event.target.value)}
              className="h-8 w-full min-w-0 rounded border border-solid border-foreground/10 bg-foreground/[0.07] px-2.5 text-base text-foreground transition-colors hover:border-foreground/30"
            />
          </Row>
          <Row label="Shape">
            <Segmented
              label="Shape"
              options={shapes}
              value={shape}
              onChange={(next) => {
                setShape(next);
                redraw({ particleShape: next });
              }}
              className="flex-1"
            />
          </Row>
          <StagedSlider
            config={gapConfig}
            value={gap}
            onChange={(next) => {
              setGap(next);
              redraw({ particleGap: next });
            }}
          />
          <StagedSlider
            config={pushConfig}
            value={push}
            onChange={(next) => {
              setPush(next);
              redraw({ mouseForce: next });
            }}
          />
        </>
      }
      actions={
        <>
          <Button
            look="primary"
            icon="scatter"
            onClick={() => drawing.current?.then(({ scatter }) => scatter())}
            className="motion-reduce:hidden max-lg:w-full lg:mr-auto"
          >
            Scatter
          </Button>
          <LinkButton icon="npm" href="https://www.npmjs.com/package/package-particlefx">npm</LinkButton>
          <LinkButton icon="github" href="https://github.com/Anmol-TheDev/package-particleFx">GitHub</LinkButton>
        </>
      }
    >
      <div
        ref={stage}
        role="img"
        aria-label="Your word, drawn with dots that react to the pointer"
        className="h-60 rounded-none sm:h-72"
      />
    </Showcase>
  );
}
