import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CodeView, type Source } from "./CodeView";
import { Icon, Segmented } from "./controls";

interface Props {
  title: string;
  /** What to do with it */
  about: ReactNode;
  /** Name shown above the code */
  file: string;
  code: Source;
  /** A live number in the corner of the stage */
  readout?: string;
  /** Rows under the stage */
  controls?: ReactNode;
  /** Buttons under the controls */
  actions?: ReactNode;
  /** The component itself */
  children: ReactNode;
}

const views = [
  { value: "preview" as const, label: "Preview", icon: <Icon name="play" className="size-4" /> },
  { value: "code" as const, label: "Code", icon: <Icon name="code" className="size-4" /> },
];

/** What an open row in the Lab shows: a stage, its controls, and the code behind it */
export function Showcase({ title, about, file, code, readout, controls, actions, children }: Props) {
  const [view, setView] = useState<"preview" | "code">("preview");

  return (
    <div className="rounded-none font-sans text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 rounded-none border-0 border-t border-solid border-foreground/10 px-4 py-3 sm:px-5">
        {/* Takes all the room next to the switch. When the switch doesn't fit, it gets a line of its own */}
        <p className="min-w-0 flex-[999_1_18rem] text-pretty text-sm leading-relaxed text-muted-foreground">{about}</p>
        <Segmented label={`View of ${title}`} options={views} value={view} onChange={setView} className="grow" />
      </div>
      {/* The code covers the preview, so switching never moves the page */}
      <div className="relative">
        <div inert={view === "code"} className={cn(view === "code" && "invisible")}>
          <div className="stage relative overflow-hidden rounded-none">
            {children}
            {readout && (
              <output className="pointer-events-none absolute right-4 top-3.5 font-mono text-xs tabular-nums text-muted-foreground">
                {readout}
              </output>
            )}
          </div>
          {(controls || actions) && (
            <div className="grid gap-2 p-3 sm:p-4">
              {controls}
              {actions && <div className="flex flex-wrap items-center gap-2 pt-2">{actions}</div>}
            </div>
          )}
        </div>
        {view === "code" && <CodeView file={file} source={code} />}
      </div>
    </div>
  );
}
