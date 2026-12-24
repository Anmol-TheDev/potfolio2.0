// X-ray mode: every element with a data-x label shows what it is, how large it
// is and who made it. The looks are in components/Xray.astro.
const root = document.documentElement;
const button = document.querySelector<HTMLButtonElement>("#xray")!;
const parts = document.querySelectorAll<HTMLElement>("[data-x]");

const measure = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const part = target as HTMLElement;
    part.dataset.size = `${part.offsetWidth}\u00a0×\u00a0${part.offsetHeight}`;
  }
});

const show = (on: boolean) => {
  root.classList.toggle("xray", on);
  button.setAttribute("aria-pressed", String(on));
  if (on) parts.forEach((part) => measure.observe(part));
  else measure.disconnect();
};

// Stays on while someone walks through the pages
const set = (on: boolean) => {
  show(on);
  sessionStorage.setItem("xray", on ? "on" : "off");
};

button.addEventListener("click", () => set(!root.classList.contains("xray")));
document.querySelector("#xray-off")!.addEventListener("click", () => {
  set(false);
  button.focus({ preventScroll: true });
});
if (sessionStorage.getItem("xray") === "on") show(true);
