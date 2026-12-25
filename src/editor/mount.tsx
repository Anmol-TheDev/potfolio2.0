import { createRoot } from "react-dom/client";
import { Panel } from "./Panel";

/** Puts the panel on the page, and returns what takes it off again */
export function mount(onClose: () => void) {
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  root.render(<Panel onClose={onClose} />);
  return () => {
    root.unmount();
    box.remove();
  };
}
