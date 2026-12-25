// The button in the left column. The editor itself is only downloaded when someone opens it.
const root = document.documentElement;
const button = document.querySelector<HTMLButtonElement>("#edit")!;
const label = button.querySelector<HTMLElement>("[data-label]")!;
const idle = label.textContent;

let unmount: (() => void) | undefined;
let loading = false;

const remember = (open: boolean) => {
  try {
    sessionStorage.setItem("editing", open ? "on" : "off");
  } catch {
    // Then it closes with the next page
  }
};

function close() {
  unmount?.();
  unmount = undefined;
  root.classList.remove("editing");
  button.setAttribute("aria-expanded", "false");
  remember(false);
  button.focus({ preventScroll: true });
}

/**
 * On the dev server, React components only load after this setup. Astro adds it to pages that
 * already have a React component, and the home page has none. A build doesn't need it.
 */
async function prepareReact() {
  const address = "/@react-refresh";
  const { default: refresh } = await import(/* @vite-ignore */ address);
  refresh.injectIntoGlobalHook(window);
  Object.assign(window, {
    $RefreshReg$: () => {},
    $RefreshSig$: () => (type: unknown) => type,
    __vite_plugin_react_preamble_installed__: true,
  });
}

async function open() {
  if (loading) return;
  // ?original shows the page without the visitor's design. Editing needs the design
  if (root.classList.contains("original")) {
    remember(true);
    return location.replace(location.pathname);
  }
  loading = true;
  try {
    if (import.meta.env.DEV) await prepareReact();
    const { mount } = await import("./mount");
    root.classList.add("editing");
    unmount = mount(close);
    button.setAttribute("aria-expanded", "true");
    label.textContent = idle;
    remember(true);
  } catch (error) {
    console.error(error);
    label.textContent = "Didn't load, try again";
  }
  loading = false;
}

button.addEventListener("click", () => (unmount ? close() : open()));
document.querySelector("#edit-reset")!.addEventListener("click", async () => {
  const { reset } = await import("./design");
  reset();
  // Shows the way back, until the next change
  root.classList.add("cleared");
  document.querySelector<HTMLElement>("#edit-undo")!.focus({ preventScroll: true });
});
document.querySelector("#edit-undo")!.addEventListener("click", async () => {
  const { undo } = await import("./design");
  undo();
  button.focus({ preventScroll: true });
});

// Stays open while someone walks through the pages
if (sessionStorage.getItem("editing") === "on" && !root.classList.contains("original")) open();
// The accent has to follow the theme, also when the editor is closed
else if (root.classList.contains("edited")) import("./design");
