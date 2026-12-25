export {};

declare global {
    interface Window {
      updateStatusBar: (mode?: EMode, commandLine?: string, fileInfo?: string, position?: string) => void;
      performSearch: (query: string) => void;
      /** Puts the lists of the page in order and gives its parts their themes. Tells if anything
       *  moved. It is in Layout.astro */
      applyDesign: (design: { order?: Record<string, string[]>; themes?: Record<string, string>; texts?: Record<string, { from: string; to: string }> }) => boolean;
      /** The visitor's design on this page. Undefined when there is none, or on ?original */
      savedDesign?: Parameters<Window["applyDesign"]>[0];
    }
    interface HTMLElement {
      /** On a [data-list]: the names of its items in the order they came */
      original?: string[];
    }
  }
