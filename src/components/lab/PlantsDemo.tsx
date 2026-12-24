import { useCallback, useEffect, useRef, useState } from "react";
import { growPlants } from "@/scripts/plants";
import { Button, LinkButton } from "./controls";
import { Showcase } from "./Showcase";
import { StagedSlider, type SliderConfig } from "./StagedSlider";

const branchesConfig: SliderConfig = { label: "Branches", min: 10, max: 70, defaultVal: 30, unit: "", stages: 7 };
const lengthConfig: SliderConfig = { label: "Step length", min: 2, max: 12, defaultVal: 6, unit: " px", stages: 6 };
const bendConfig: SliderConfig = { label: "Bend", min: 5, max: 45, defaultVal: 15, unit: "°", stages: 9 };

const source = () => import("@/scripts/plants.ts?raw");

export default function PlantsDemo() {
  const [branches, setBranches] = useState(branchesConfig.defaultVal);
  const [length, setLength] = useState(lengthConfig.defaultVal);
  const [bend, setBend] = useState(bendConfig.defaultVal);

  const canvas = useRef<HTMLCanvasElement>(null);
  const stop = useRef(() => {});

  const grow = useCallback(() => {
    const { clientWidth: width, clientHeight: height } = canvas.current!.parentElement!;
    stop.current();
    stop.current = growPlants(canvas.current!, { width, height, color: "#888888b0", branches, length, bend });
  }, [branches, length, bend]);

  useEffect(() => {
    // Also runs once at the start
    const resized = new ResizeObserver(grow);
    resized.observe(canvas.current!.parentElement!);
    return () => {
      resized.disconnect();
      stop.current();
    };
  }, [grow]);

  return (
    <Showcase
      title="Plants"
      about="The branches that grow behind this page, no two alike. Change how they grow. The idea is Anthony Fu's."
      file="plants.ts"
      code={source}
      controls={
        <>
          <StagedSlider config={branchesConfig} value={branches} onChange={setBranches} />
          <StagedSlider config={lengthConfig} value={length} onChange={setLength} />
          <StagedSlider config={bendConfig} value={bend} onChange={setBend} />
        </>
      }
      actions={
        <>
          <Button look="primary" icon="plant" onClick={grow} className="max-lg:w-full lg:mr-auto">
            Grow again
          </Button>
          <LinkButton icon="github" href="https://github.com/antfu/antfu.me">Original by Anthony Fu</LinkButton>
        </>
      }
    >
      <div className="h-60 rounded-none sm:h-72">
        <canvas ref={canvas} role="img" aria-label="Branches growing in from the edges" className="block rounded-none" />
      </div>
    </Showcase>
  );
}
