import { createRoot } from "react-dom/client";
import { Editor } from "./Editor";

/** Puts the editor on the page, and returns what takes it off again */
export function mount(onClose: () => void) {
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  root.render(<Editor onClose={onClose} />);
  return () => {
    root.unmount();
    box.remove();
  };
}
