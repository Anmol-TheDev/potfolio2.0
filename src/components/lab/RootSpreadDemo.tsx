import { useCallback, useEffect, useRef, useState } from "react";
import { growRoots } from "@/scripts/root-spread";
import { Button } from "./controls";
import { Showcase } from "./Showcase";
import { StagedSlider, type SliderConfig } from "./StagedSlider";
import { useShown } from "./useShown";

const branchesConfig: SliderConfig = { label: "Branches", min: 10, max: 70, defaultVal: 30, unit: "", stages: 7 };
const lengthConfig: SliderConfig = { label: "Step length", min: 2, max: 12, defaultVal: 6, unit: " px", stages: 6 };
const bendConfig: SliderConfig = { label: "Bend", min: 5, max: 45, defaultVal: 15, unit: "°", stages: 9 };

const source = () => import("@/scripts/root-spread.ts?raw");

export default function RootSpreadDemo() {
  const [branches, setBranches] = useState(branchesConfig.defaultVal);
  const [length, setLength] = useState(lengthConfig.defaultVal);
  const [bend, setBend] = useState(bendConfig.defaultVal);

  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  /** What is on the canvas now, and what stops it */
  const grown = useRef({ width: 0, stop: () => {} });

  const grow = useCallback(() => {
    const { clientWidth: width, clientHeight: height } = stage.current!;
    grown.current.stop();
    if (width) grown.current = { width, stop: growRoots(canvas.current!, { width, height, color: "#888888b0", branches, length, bend }) };
  }, [branches, length, bend]);

  useShown(stage, grow);
  useEffect(() => {
    // Not before it was seen
    if (grown.current.width) grow();
    const resized = new ResizeObserver(() => {
      const width = stage.current!.clientWidth;
      if (grown.current.width && width && width !== grown.current.width) grow();
    });
    resized.observe(stage.current!);
    return () => {
      resized.disconnect();
      grown.current.stop();
    };
  }, [grow]);

  return (
    <Showcase
      title="Root Spread"
      about="Change how the roots grow, then let them grow again. No two are alike."
      file="root-spread.ts"
      code={source}
      controls={
        <>
          <StagedSlider config={branchesConfig} value={branches} onChange={setBranches} />
          <StagedSlider config={lengthConfig} value={length} onChange={setLength} />
          <StagedSlider config={bendConfig} value={bend} onChange={setBend} />
        </>
      }
      actions={
        <Button look="primary" icon="plant" onClick={grow} className="max-lg:w-full">
          Grow again
        </Button>
      }
    >
      <div ref={stage} className="h-60 rounded-none sm:h-72">
        <canvas ref={canvas} role="img" aria-label="Roots growing in from the edges" className="block rounded-none" />
      </div>
    </Showcase>
  );
}
