// Reveal cards and entries as they scroll into view
const revealItems = document.querySelectorAll<HTMLElement>("[data-reveal]");

const reveal = (item: HTMLElement) => {
  item.classList.add("revealing", "revealed");
  // Drop the reveal transition afterwards, so it doesn't override hover transitions
  setTimeout(() => item.classList.remove("revealing"), 900);
};

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries
      .filter((entry) => entry.isIntersecting)
      .forEach((entry, i) => {
        const item = entry.target as HTMLElement;
        item.style.setProperty("--reveal-delay", `${Math.min(i * 80, 240)}ms`);
        reveal(item);
        revealObserver.unobserve(item);
      });
  },
  { rootMargin: "0px 0px -8% 0px" },
);
revealItems.forEach((item) => revealObserver.observe(item));
document.documentElement.classList.add("reveal-ready");

// Light up the timeline entry that is currently being read
const timelineObserver = new IntersectionObserver(
  (entries) =>
    entries.forEach(({ target, isIntersecting }) =>
      target.classList.toggle("in-focus", isIntersecting),
    ),
  { rootMargin: "-30% 0px -55% 0px" },
);
document
  .querySelectorAll(".timeline-item")
  .forEach((item) => timelineObserver.observe(item));

// The left column stays where it is while the page scrolls. One that is taller than the window
// scrolls to its end first
const side = document.querySelector<HTMLElement>(".side-column");
if (side) {
  const stick = () => {
    const gap = parseFloat(getComputedStyle(side.parentElement!).paddingTop);
    side.style.top = `${Math.min(gap, innerHeight - side.offsetHeight - 24)}px`;
  };
  new ResizeObserver(stick).observe(side);
  addEventListener("resize", stick);
}

// Pointer-following glow
document.querySelectorAll<HTMLElement>("[data-spotlight]").forEach((card) => {
  card.addEventListener("pointermove", (event) => {
    const { left, top } = card.getBoundingClientRect();
    card.style.setProperty("--spot-x", `${event.clientX - left}px`);
    card.style.setProperty("--spot-y", `${event.clientY - top}px`);
  });
});

// Copy email
document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((button) => {
  const label = button.querySelector<HTMLElement>("[data-copy-label]")!;
  const idle = label.textContent;
  let timer: ReturnType<typeof setTimeout>;

  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy!);
      button.dataset.copied = "true";
      label.textContent = "Copied";
    } catch {
      label.textContent = "Couldn't copy";
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      delete button.dataset.copied;
      label.textContent = idle;
    }, 2000);
  });
});
