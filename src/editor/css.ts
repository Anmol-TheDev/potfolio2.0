// The CSS that visitors write themselves. Every line is checked, and only what passes gets on
// the page. The rest of a text still works when one line is wrong.
export interface Problem {
  line: number;
  message: string;
}
interface Declaration {
  line: number;
  text: string;
}
interface Rule {
  line: number;
  head: string;
  body: Entry[];
}
type Entry = Declaration | Rule;

/** Browsers without @scope can't keep the CSS inside one part, so they don't get any of it */
export const canScope = "CSSScopeRule" in window;

// ─── Reading ─────────────────────────────────────────────────────────────────

function parse(source: string, problems: Problem[]): Entry[] {
  // Comments turn into spaces, so everything keeps its line
  const text = source.replace(/\/\*[\s\S]*?(\*\/|$)/g, (comment) => comment.replace(/[^\n]/g, " "));
  let i = 0;

  const block = (depth: number): Entry[] => {
    const entries: Entry[] = [];
    let start = i;
    let quote = "";
    const piece = () => {
      const raw = text.slice(start, i);
      return { text: raw.trim(), line: text.slice(0, start + raw.search(/\S|$/)).split("\n").length };
    };
    const declare = () => {
      const { text: declaration, line } = piece();
      if (declaration) entries.push({ line, text: declaration });
      start = i + 1;
    };
    for (; i < text.length; i++) {
      const c = text[i];
      if (quote) {
        if (c === "\\") i++;
        else if (c === quote || c === "\n") quote = "";
      } else if (c === '"' || c === "'") quote = c;
      else if (c === ";") declare();
      else if (c === "{") {
        const { text: head, line } = piece();
        i++;
        entries.push({ line, head, body: block(depth + 1) });
        start = i + 1;
      } else if (c === "}") {
        declare();
        if (depth) return entries;
        problems.push({ line: text.slice(0, i).split("\n").length, message: "This } closes nothing." });
      }
    }
    declare();
    if (depth) problems.push({ line: text.split("\n").length, message: "A } is missing at the end." });
    return entries;
  };
  return block(0);
}

// ─── Checking ────────────────────────────────────────────────────────────────

const properties = [...getComputedStyle(document.documentElement)].concat(
  "margin", "padding", "border", "background", "font", "border-radius", "inset", "gap", "flex", "grid", "outline", "transition", "animation", "overflow", "text-decoration", "border-color", "border-width", "border-style",
);

function distance(a: string, b: string) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + Number(a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

function similar(name: string) {
  const [best] = properties.map((property) => ({ property, far: distance(name, property) })).sort((a, b) => a.far - b.far);
  return best.far <= Math.max(1, Math.floor(name.length / 3)) ? ` Did you mean ${best.property}?` : "";
}

/** Gives back the declaration when it can be used */
function checked({ text, line }: Declaration, problems: Problem[], strong: boolean): string {
  const fail = (message: string) => (problems.push({ line, message }), "");
  const colon = text.indexOf(":");
  if (colon < 1) return fail(`"${text.slice(0, 30)}" needs a colon and a value.`);
  const name = text.slice(0, colon).trim();
  const value = text.slice(colon + 1).replace(/!\s*important\s*$/i, "").trim();
  if (!value) return fail(`${name} has no value yet.`);
  // Also catches url( written with an escape
  if (/url\s*\(|image-set|image\s*\(|src\s*\(/i.test(value) || (value.includes("\\") && name !== "content"))
    return fail("Files and addresses can't be used here.");
  if (!name.startsWith("--") && !CSS.supports(name, value)) {
    if (/\n[^:]*:/.test(value)) return fail("A ; is missing at the end of this line.");
    if (!CSS.supports(name, "inherit")) return fail(`${name.slice(0, 30)} isn't a CSS property.${similar(name.toLowerCase())}`);
    return fail(`${name} can't be "${value.slice(0, 30)}".`);
  }
  // The site's own classes would win otherwise
  return `${name}: ${value}${strong ? " !important" : ""};`;
}

const nowhere = document.createDocumentFragment();
const fitsSelector = (selector: string) =>
  // The second one is for a selector such as "> p"
  [selector, `:scope ${selector}`].some((candidate) => {
    try {
      nowhere.querySelector(candidate);
      return true;
    } catch {
      return false;
    }
  });

function write(entries: Entry[], problems: Problem[], frames = false): string {
  return entries
    .map((entry) => {
      if ("text" in entry) return entry.text.startsWith("@") ? (problems.push({ line: entry.line, message: `${entry.text.split(/\s/)[0]} can't be used here.` }), "") : checked(entry, problems, !frames);
      const { head, line, body } = entry;
      const fail = (message: string) => (problems.push({ line, message }), "");
      if (/url\s*\(|\\/i.test(head)) return fail("Files and addresses can't be used here.");
      const at = head.match(/^@([\w-]+)/)?.[1];
      if (at && !["media", "supports", "container", "keyframes"].includes(at)) return fail(`@${at} can't be used here.`);
      if (!at && !frames) {
        if (!head) return fail("There is no selector before this {.");
        if (/(^|[\s,>+~])(html|body|:root)\b/.test(head)) return fail(":scope is the outermost thing here. body and :root are out of reach.");
        if (!fitsSelector(head)) return fail(`"${head.slice(0, 40)}" isn't a selector.`);
      }
      return `${head} { ${write(body, problems, frames || at === "keyframes")} }`;
    })
    .filter(Boolean)
    .join("\n");
}

// ─── The result ──────────────────────────────────────────────────────────────

interface Result {
  css: string;
  problems: Problem[];
}
const done = new Map<string, Result>();

/** `address` is what the CSS is for. Declarations without a selector apply to that itself */
export function compile(address: string, source: string): Result {
  const key = `${address}\n${source}`;
  const known = done.get(key);
  if (known) return known;

  const problems: Problem[] = [];
  const entries = parse(source, problems);
  const own = entries.filter((entry) => "text" in entry);
  const rules = entries.filter((entry) => "head" in entry);
  const written = [own.length && `:scope { ${write(own, problems)} }`, write(rules, problems)].filter(Boolean).join("\n");
  // The browser reads it once more on its own, so whatever is left is whole and can't reach out
  const test = new CSSStyleSheet();
  test.replaceSync(written);
  const safe = [...test.cssRules].map(({ cssText }) => cssText).join("\n");
  // The buttons that bring the original back stay as they are
  const css = safe && `@scope (${address})${address === "main" ? " to (.site-controls)" : ""} {\n${safe}\n}`;
  problems.sort((a, b) => a.line - b.line);
  const result = { css, problems };
  if (done.size > 200) done.clear();
  done.set(key, result);
  return result;
}
