// Writing CSS by hand, for whatever is picked. The checks are in css.ts
import { useEffect, useRef, useState, type ReactNode } from "react";
import { canScope, compile } from "./css";

const LONGEST = 6000;

/** Colours the text behind the field. It only has to look right, css.ts does the real reading */
function paint(source: string, wrong: Set<number>): ReactNode[] {
  return source.split("\n").map((line, i) => {
    const [, space, name, value] = line.match(/^(\s*)([\w-]+\s*:)(?!.*\{)(.*)$/) ?? [];
    return (
      <span key={i} className={wrong.has(i + 1) ? "css-wrong" : undefined}>
        {/^\s*\/\*/.test(line) ? <span className="token-comment">{line}</span> : name ? <>{space}<span className="token-tag">{name}</span><span className="token-string">{value}</span></> : line}
        {"\n"}
      </span>
    );
  });
}

export function CssBox({ address, name, source, onChange }: { address: string; name: string; source: string; onChange: (source: string) => void }) {
  const { problems } = compile(address, source);
  // Nobody wants to hear about a line they are still typing
  const [shown, setShown] = useState(problems);
  useEffect(() => {
    const timer = setTimeout(() => setShown(problems), problems.length ? 700 : 0);
    return () => clearTimeout(timer);
  }, [problems]);
  const field = useRef<HTMLTextAreaElement>(null);

  if (!canScope)
    return <p className="p-2 text-sm leading-relaxed text-foreground">This browser is too old to keep your CSS away from the rest of the page. Everything else works.</p>;

  return (
    <>
      <div className="css-field" onClick={() => field.current?.focus()}>
        <pre aria-hidden="true">{paint(source, new Set(shown.map(({ line }) => line)))}</pre>
        <textarea
          ref={field}
          aria-label={`CSS for ${name}`}
          aria-describedby="css-problems"
          value={source}
          maxLength={LONGEST}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          placeholder={[`/* ${name} */`, "letter-spacing: 1px;", "", "/* a link inside it */", "a:hover {", "  color: tomato;", "}"].join("\n")}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
      <ul id="css-problems" className="grid gap-1 px-1 text-xs leading-relaxed text-foreground empty:hidden">
        {shown.slice(0, 4).map(({ line, message }) => (
          <li key={`${line}${message}`}>
            <b>Line {line}:</b> {message}
          </li>
        ))}
        {shown.length > 4 && <li>And {shown.length - 4} more.</li>}
        {!shown.length && source.trim() && <li>Every line works.</li>}
      </ul>
    </>
  );
}
