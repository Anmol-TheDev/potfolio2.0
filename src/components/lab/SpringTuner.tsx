import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, CopyButton } from "./controls";
import { Showcase } from "./Showcase";
import { StagedSlider, type SliderConfig } from "./StagedSlider";

const stiffnessConfig: SliderConfig = { label: "Stiffness", min: 100, max: 500, defaultVal: 200, unit: "", stages: 9 };
const dampingConfig: SliderConfig = { label: "Damping", min: 10, max: 40, defaultVal: 10, unit: "", stages: 7 };
const massConfig: SliderConfig = { label: "Mass", min: 1, max: 2, defaultVal: 1, unit: "", stages: 5, decimals: 2 };

// Long enough for the slowest spring the sliders can make
const SECONDS = 1.6;
const POINTS = 240;
/** Pixels between the start and the goal. The space above is for springs that shoot past it */
const TRAVEL = 120;
const HEIGHT = 240;
const FLOOR = 24;

const source = () => import("./StagedSlider.tsx?raw");

/** Where a spring is at every moment: from 0, past 1, and back until it rests there */
function release(stiffness: number, damping: number, mass: number) {
  const tick = SECONDS / POINTS / 20;
  const path = [0];
  let position = 0;
  let speed = 0;
  for (let i = 1; i <= POINTS; i++) {
    for (let j = 0; j < 20; j++) {
      speed += (((1 - position) * stiffness - speed * damping) / mass) * tick;
      position += speed * tick;
    }
    path.push(position);
  }
  return path;
}

export default function SpringTuner() {
  const [stiffness, setStiffness] = useState(stiffnessConfig.defaultVal);
  const [damping, setDamping] = useState(dampingConfig.defaultVal);
  const [mass, setMass] = useState(massConfig.defaultVal);

  const path = useMemo(() => release(stiffness, damping, mass), [stiffness, damping, mass]);
  const overshoot = Math.round((Math.max(...path) - 1) * 100);
  // Settled means: within 2% of the goal from there on
  const settled = (path.findLastIndex((at) => Math.abs(at - 1) > 0.02) / POINTS) * SECONDS;
  const curve = path.map((at, i) => `${i ? "L" : "M"}${i} ${HEIGHT - FLOOR - at * TRAVEL}`).join("");

  const stage = useRef<HTMLDivElement>(null);

  const play = useCallback(() => {
    const timing = { duration: SECONDS * 1000, fill: "forwards" as const };
    const ride = path.map((at) => ({ transform: `translateY(${-at * TRAVEL}px)` }));
    stage.current!.querySelectorAll("[data-ride]").forEach((item) => item.animate(ride, timing));
    stage.current!.querySelector("[data-time]")!.animate([{ left: "0%" }, { left: "100%" }], timing);
  }, [path]);

  // Plays the new spring once the sliders rest for a moment
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(play, 150);
    return () => clearTimeout(timer);
  }, [play]);

  return (
    <Showcase
      title="Staged slider"
      about="My range bar that moves in stages, by drag or with the arrow keys. Here it tunes a spring: the box rides the curve you make."
      file="StagedSlider.tsx"
      code={source}
      readout={`${overshoot > 0 ? `overshoots ${overshoot}%, ` : ""}settles in ${settled.toFixed(2)} s`}
      controls={
        <>
          <StagedSlider config={stiffnessConfig} value={stiffness} onChange={setStiffness} />
          <StagedSlider config={dampingConfig} value={damping} onChange={setDamping} />
          <StagedSlider config={massConfig} value={mass} onChange={setMass} />
        </>
      }
      actions={
        <>
          <Button look="primary" icon="play" onClick={play} className="max-lg:flex-1 lg:mr-auto">
            Play again
          </Button>
          <CopyButton
            label="Copy spring"
            text={`{ type: "spring", stiffness: ${stiffness}, damping: ${damping}, mass: ${mass} }`}
            className="max-lg:flex-1"
          />
        </>
      }
    >
      <div ref={stage} className="graph-paper relative flex rounded-none" style={{ height: HEIGHT }}>
        <div className="relative flex-1 rounded-none">
          <svg
            viewBox={`0 0 ${POINTS} ${HEIGHT}`}
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full rounded-none"
            role="img"
            aria-label="Position of the box over time"
          >
            <path
              d={`M0 ${HEIGHT - FLOOR - TRAVEL}H${POINTS}`}
              className="stroke-foreground/30"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
            <path d={curve} fill="none" className="stroke-primary" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
          <div data-time className="absolute left-full rounded-none" style={{ bottom: FLOOR }}>
            <div
              data-ride
              className="absolute -bottom-1.5 -left-1.5 size-3 rounded-full bg-foreground"
              style={{ transform: `translateY(${-TRAVEL}px)` }}
            />
          </div>
        </div>
        <div className="relative w-24">
          <div
            data-ride
            className="absolute left-1/2 -ml-5 size-10 rounded-md bg-primary"
            style={{ bottom: FLOOR - 20, transform: `translateY(${-TRAVEL}px)` }}
          />
        </div>
      </div>
    </Showcase>
  );
}
