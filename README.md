# Portfolio.dev

This is a personal portfolio website built with Astro, TypeScript, and Tailwind CSS. It features a unique Neovim-inspired theme and includes sections for About, Experience, Education, Skills, and Projects.

## Features

*   **Neovim-inspired theme:** A unique theme that mimics the look and feel of the Neovim editor.
*   **Multiple Sections:** Includes sections for About, Experience, Education, Skills, and Projects.
*   **Lab:** `/lab` runs components live, with controls and their code. To add one, write a demo with `Showcase.tsx` in `src/components/lab/` and put it on the page. Notes are MDX files in `src/pages/lab/`.
*   **Edit this site:** Visitors can click any part of a page and restyle it with sliders, drag it to a new place, or drop a colour theme on it. "Surprise me" makes a whole new look. Everything can be undone, is saved in the visitor's browser, and never changes the page for others or in print. `?original` in the address shows the page without it. To make something editable, give it `data-part="its id"` and an entry in `src/editor/parts.ts`.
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

Distributed under the MIT License. See `LICENSE` for more information.
