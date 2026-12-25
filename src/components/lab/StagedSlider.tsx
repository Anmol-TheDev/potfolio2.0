import { useCallback, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface SliderConfig {
  label: string;
  min: number;
  max: number;
  defaultVal: number;
  unit: string;
  stages: number;
  decimals?: number;
}

interface StagedSliderProps {
  config: SliderConfig;
  value?: number;
  onChange?: (value: number) => void;
  /** The track always goes below the label, for narrow places */
  stacked?: boolean;
}

// ─── Single Slider ───────────────────────────────────────────────────────────

export function StagedSlider({ config, value, onChange, stacked = false }: StagedSliderProps) {
  const { label, min, max, unit, stages, decimals = 0 } = config;
  const [internalValue, setInternalValue] = useState(config.defaultVal);
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const current = value ?? internalValue;

  const snap = useCallback(
    (pct: number) => {
      const clamped = Math.max(0, Math.min(1, pct));
      const raw = min + clamped * (max - min);
      const step = (max - min) / (stages - 1);
      const idx = Math.max(0, Math.min(stages - 1, Math.round((raw - min) / step)));
      return min + idx * step;
    },
    [min, max, stages]
  );

  const getPct = useCallback(
    (clientX: number) => {
      if (!trackRef.current) return 0;
      const rect = trackRef.current.getBoundingClientRect();
      return (clientX - rect.left) / rect.width;
    },
    []
  );

  const update = useCallback(
    (val: number) => {
      if (val === current) return;
      setInternalValue(val);
      onChange?.(val);
    },
    [current, onChange]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      draggingRef.current = true;
      trackRef.current?.setPointerCapture(e.pointerId);
      trackRef.current?.focus({ preventScroll: true });
      update(snap(getPct(e.clientX)));
    },
    [snap, getPct, update]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!draggingRef.current) return;
      update(snap(getPct(e.clientX)));
    },
    [snap, getPct, update]
  );

  const handlePointerUp = useCallback(() => {
    draggingRef.current = false;
  }, []);

  // One stage per key press
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const step = (max - min) / (stages - 1);
      const next = {
        ArrowRight: current + step,
        ArrowUp: current + step,
        ArrowLeft: current - step,
        ArrowDown: current - step,
        Home: min,
        End: max,
      }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      update(snap((next - min) / (max - min)));
    },
    [current, min, max, stages, snap, update]
  );

  const pct = Math.max(0, Math.min(1, (current - min) / (max - min))) * 100;
  const displayValue = decimals > 0 ? current.toFixed(decimals) : Math.round(current);

  // Generate tick marks
  const ticks = Array.from({ length: stages }, (_, i) => (i / (stages - 1)) * 100);

  return (
    // On phones the track moves below the label, so it can use the full width
    <div className={cn("flex flex-wrap items-center gap-y-2.5 px-3.5 py-3 bg-foreground/[0.04] backdrop-blur-xl border border-foreground/10 rounded-md", !stacked && "lg:h-11 lg:flex-nowrap lg:py-0")}>
      <span className={cn("text-[0.8125rem] text-muted-foreground whitespace-nowrap flex-1", !stacked && "lg:flex-none lg:w-[130px]")}>
        {label}
      </span>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={current}
        aria-valuetext={`${displayValue}${unit}`}
        // The space above and below the track reacts too, which makes it easier to hit
        className={cn("order-last basis-full flex-1 relative h-[1.125rem] rounded-none cursor-pointer select-none touch-pan-y before:absolute before:inset-x-0 before:-inset-y-3", !stacked && "lg:order-none lg:basis-0")}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div className="absolute inset-0 rounded-none bg-foreground/[0.07] border border-foreground/[0.08]" />

        <div
          className="absolute left-0 top-0 bottom-0 rounded-none bg-foreground/[0.28] pointer-events-none transition-[width] duration-75"
          style={{ width: `${pct}%` }}
        />

        <div className="absolute inset-0 pointer-events-none">
          {ticks.map((pos) => (
            <div
              key={pos}
              className="absolute top-0 bottom-0 w-px bg-black/35 -translate-x-1/2"
              style={{ left: `${pos}%` }}
            />
          ))}
        </div>

        <div
          className="absolute top-1/2 w-[3px] h-[1.875rem] bg-foreground rounded-[1px] -translate-x-1/2 -translate-y-1/2 z-10 shadow-[0_0_4px_rgba(0,0,0,0.5)] cursor-grab active:cursor-grabbing"
          style={{ left: `${pct}%` }}
        />
      </div>

      <span className="text-[0.8125rem] text-muted-foreground text-right min-w-14 pl-3.5 shrink-0 tabular-nums">
        {displayValue}{unit}
      </span>
    </div>
  );
}

interface StagedSliderGroupProps {
  configs: SliderConfig[];
  values?: Record<string, number>;
  onChange?: (label: string, value: number) => void;
}

export function StagedSliderGroup({ configs, values, onChange }: StagedSliderGroupProps) {
  return (
    <div className="flex flex-col gap-2 p-4 font-sans">
      {configs.map((cfg) => (
        <StagedSlider
          key={cfg.label}
          config={cfg}
          value={values?.[cfg.label]}
          onChange={(val) => onChange?.(cfg.label, val)}
        />
      ))}
    </div>
  );
}
