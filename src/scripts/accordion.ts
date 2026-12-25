// Rows that open one at a time. The title someone clicks stays under the pointer while the row that
// was open closes, even when that one is above it. All heights are whole pixels, or the title would
// tremble: the browser only scrolls by whole pixels too.

/** How fast a row opens: larger is faster */
const SPEED = 11;
/** Space between an open row and the edge of the window */
const EDGE = 24;
/** Starts softly and ends softly, like a spring that never swings back */
const ease = (time: number) => 1 - (1 + time) * Math.exp(-time);
/** From here on nobody sees the rest of the movement */
const DONE = 9;

/** Every row is a box with a <details> in it, which has its content in a .panel */
export function startAccordion(list: HTMLElement) {
  const rows = [...list.querySelectorAll("details")].map((details) => ({
    details,
    box: details.parentElement!,
    title: details.querySelector("summary")!,
    panel: details.querySelector<HTMLElement>(".panel")!,
  }));
  type Row = (typeof rows)[number];
  const isOpen = ({ box }: Row) => box.hasAttribute("data-open");
  const contentOf = ({ panel }: Row) => (panel.firstElementChild as HTMLElement).offsetHeight;

  let frame = 0;
  let steering = new AbortController();

  /** Opens a row, or none, and closes the others. The title that was clicked stays where it is */
  function show(row: Row | undefined, { title }: Row, instantly = matchMedia("(prefers-reduced-motion: reduce)").matches) {
    cancelAnimationFrame(frame);
    steering.abort();
    steering = new AbortController();

    const start = title.getBoundingClientRect().top;
    const moves = rows
      .filter((one) => one.details.open || one === row)
      .map((one) => ({ ...one, from: one.details.open ? one.panel.offsetHeight : 0, opens: one === row }));
    for (const one of rows) one.box.toggleAttribute("data-open", one === row);

    let goal = start;
    if (row) {
      row.details.open = true;
      // Moves up when there isn't enough room below, but never out of the window
      goal = Math.max(EDGE, Math.min(start, innerHeight - EDGE - title.offsetHeight - contentOf(row)));
    }
    // Whoever scrolls in the meantime knows better
    const { signal } = steering;
    const letGo = () => steering.abort();
    for (const type of ["wheel", "touchmove"]) addEventListener(type, letGo, { signal, passive: true });

    const began = performance.now();
    const step = (now: number) => {
      const time = Math.max(0, ((now - began) / 1000) * SPEED);
      const done = instantly || time > DONE;
      const part = done ? 1 : ease(time);
      // The content can still change its height, so it's asked for every time
      const heights = moves.map((move) => Math.round(move.from + ((move.opens ? contentOf(move) : 0) - move.from) * part));
      moves.forEach(({ panel }, i) => (panel.style.height = `${heights[i]}px`));
      if (!signal.aborted) {
        const top = Math.round(title.getBoundingClientRect().top - (start + (goal - start) * part));
        if (top) scrollBy({ top, behavior: "instant" });
      }
      if (!done) return void (frame = requestAnimationFrame(step));
      letGo();
      for (const { details, panel, opens } of moves) {
        details.open = opens;
        panel.style.height = "";
      }
    };
    if (instantly) step(began);
    else frame = requestAnimationFrame(step);
  }

  for (const row of rows) {
    // The browser would close the others at once
    row.details.removeAttribute("name");
    row.title.addEventListener("click", (event) => {
      event.preventDefault();
      show(isOpen(row) ? undefined : row, row);
    });
    // Searching on the page opens a row as well
    row.details.addEventListener("toggle", () => row.details.open && !isOpen(row) && !row.panel.style.height && show(row, row));
  }
  list.dataset.ready = "";

  /** An address such as /lab#scrollspy opens that row */
  const fromAddress = (instantly?: boolean) => {
    const row = rows.find(({ box }) => box.id === location.hash.slice(1));
    if (!row || isOpen(row)) return;
    show(row, row, instantly);
    if (instantly) row.box.scrollIntoView({ behavior: "instant" });
  };
  fromAddress(true);
  addEventListener("hashchange", () => fromAddress());
}
