export {};

declare global {
    interface Window {
      updateStatusBar: (mode?: EMode, commandLine?: string, fileInfo?: string, position?: string) => void;
      performSearch: (query: string) => void;
      /** Puts the lists of the page in order, and tells if anything moved. It is in Layout.astro */
      arrange: (order: Record<string, string[]>) => boolean;
    }
    interface HTMLElement {
      /** On a [data-list]: the names of its items in the order they came */
      original?: string[];
    }
  }
