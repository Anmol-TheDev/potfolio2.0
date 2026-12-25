# Portfolio.dev

This is a personal portfolio website built with Astro, TypeScript, and Tailwind CSS. It features a unique Neovim-inspired theme and includes sections for About, Experience, Education, Skills, and Projects.

## Features

*   **Neovim-inspired theme:** A unique theme that mimics the look and feel of the Neovim editor.
*   **Multiple Sections:** Includes sections for About, Experience, Education, Skills, and Projects.
*   **Lab:** `/lab` runs components live, with controls and their code. They open one at a time, and `/lab#scrollspy` opens that one. To add one, write a demo with `Showcase.tsx` in `src/components/lab/`, draw a small model of it in `Glyph.astro`, and put it on the page in an `Exhibit`.
*   **Edit this site:** Visitors can drag anything on a page to a new place, resize and turn it, restyle it, type over text, hide it, or write their own CSS for it. The dots on sections, cards and skills sort them instead, and colour themes can be dropped on the page. "Surprise me" makes a whole new look, "Tidy up" brings everything back to its place. Everything can be undone, is saved in the visitor's browser, and never changes the page for others or in print. `?original` in the address shows the page without it. To make something editable, give it `data-part="its id"` and an entry in `src/editor/parts.ts`. Everything inside it can be picked by itself then.
*   **Responsive Design:** The website is designed to be responsive and work on all devices.
*   **Live CV:** The portfolio data is sourced from a `cv.json` file, making it easy to update.

## Tech Stack

*   **Astro:** The web framework for building the website.
*   **TypeScript:** For type safety and improved developer experience.
*   **Tailwind CSS:** For styling the website.
*   **React:** Used for some interactive components.
*   **Vercel:** For deployment.

## Getting Started

To get a local copy up and running, follow these simple steps.

### Prerequisites

*   Node.js (v22.x or later)
*   npm

### Installation

1.  Clone the repo
    ```sh
    git clone https://github.com/Anmol-TheDev/potfolio2.0
    ```
2.  Install NPM packages
    ```sh
    pnpm install
    ```

### Running the Development Server

To run the development server, use the following command:

```sh
pnpm run dev
```

This will start the development server at `http://localhost:4321`.

## License

Distributed under the MIT License. See `LICENSE` for more information. The code that came from others, and its licences, is in `THIRD-PARTY-LICENSES.md`.
