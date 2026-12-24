import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CopyButton } from "./controls";

/** The code itself, or a function that loads it when someone opens it */
export type Source = string | (() => Promise<{ default: string }>);

const KEYWORDS =
  "as|async|await|break|catch|const|continue|default|else|export|extends|for|from|function|if|import|in|interface|keyof|let|new|null|of|return|throw|true|false|try|type|typeof|undefined|void|while";

// Comments, strings, tags, keywords and numbers. Enough to colour the code in this folder
const TOKENS = new RegExp(
  [
    /(?<comment>\/\/.*|\/\*[\s\S]*?\*\/)/,
    /(?<string>"[^"\n]*"|'[^'\n]*'|`[^`]*`)/,
    /(?<tag>(?<![\w)\]])<\/?[\w.]*|\/?>(?=\s*$))/,
    new RegExp(`(?<keyword>(?<![\\w.$-])(?:${KEYWORDS})(?![\\w$-]))`),
    /(?<number>\b\d[\d._]*\b)/,
  ]
    .map((part) => part.source)
    .join("|"),
  "gm",
);

function colour(code: string) {
  const parts: ReactNode[] = [];
  let end = 0;
  for (const match of code.matchAll(TOKENS)) {
    const [kind, text] = Object.entries(match.groups!).find(([, found]) => found !== undefined)!;
    if (!text) continue;
    parts.push(code.slice(end, match.index));
    parts.push(<span key={match.index} className={`token-${kind}`}>{text}</span>);
    end = match.index + text.length;
  }
  parts.push(code.slice(end));
  return parts;
}

export function CodeView({ file, source }: { file: string; source: Source }) {
  const [loaded, setLoaded] = useState("");
  const code = typeof source === "string" ? source : loaded;
  const coloured = useMemo(() => colour(code), [code]);

  useEffect(() => {
    if (typeof source === "string") return;
    source().then(
      (module) => setLoaded(module.default.replace(/\r\n/g, "\n").trim()),
      () => setLoaded("// The code didn't load. Please reload the page."),
    );
  }, [source]);

  return (
    <div className="absolute inset-0 flex flex-col rounded-none bg-background">
      <div className="flex items-center justify-between gap-4 rounded-none border-0 border-y border-solid border-foreground/10 py-2 pl-5 pr-3">
        <span className="truncate font-mono text-xs text-muted-foreground">{file}</span>
        <CopyButton text={code} />
      </div>
      <pre
        tabIndex={0}
        aria-label={`Code of ${file}`}
        className="m-0 flex-1 overflow-auto rounded-none p-5 font-mono text-xs leading-relaxed text-foreground"
      >
        <code>{coloured}</code>
      </pre>
    </div>
  );
}
