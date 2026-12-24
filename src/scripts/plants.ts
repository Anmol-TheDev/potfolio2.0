// Branches that grow in from the edges of a canvas: behind every page, and in the Lab.
// After ArtPlum.vue by Anthony Fu (https://github.com/antfu/antfu.me, MIT)

const r180 = Math.PI;
const r90 = Math.PI / 2;

interface Options {
  width: number;
  height: number;
  color?: string;
  /** Steps that are likely to branch, before a plant starts to thin out */
  branches?: number;
  /** Longest step, in pixels */
  length?: number;
  /** Sharpest turn from one step to the next, in degrees */
  bend?: number;
}

interface Counter {
  value: number;
}

const randomMiddle = (): number => Math.random() * 0.6 + 0.2;

const initCanvas = (canvas: HTMLCanvasElement, width: number, height: number) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to get canvas context");

  const dpi = window.devicePixelRatio || 1;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.width = dpi * width;
  canvas.height = dpi * height;
  ctx.scale(dpi, dpi);

  return ctx;
};

const polar2cart = (x: number, y: number, r: number, theta: number): [number, number] => [
  x + r * Math.cos(theta),
  y + r * Math.sin(theta),
];

/** Clears the canvas and lets new plants grow on it. Returns a function that stops them */
export function growPlants(
  canvas: HTMLCanvasElement,
  { width, height, color = "#88888825", branches = 30, length = 6, bend = 15 }: Options,
) {
  const ctx = initCanvas(canvas, width, height);
  ctx.lineWidth = 1;
  ctx.strokeStyle = color;

  const turn = (bend / 180) * Math.PI;
  let steps: Array<() => void> = [];
  let request = 0;

  const step = (x: number, y: number, rad: number, counter: Counter = { value: 0 }): void => {
    const [nx, ny] = polar2cart(x, y, Math.random() * length, rad);
    counter.value += 1;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nx, ny);
    ctx.stroke();

    const rad1 = rad + Math.random() * turn;
    const rad2 = rad - Math.random() * turn;

    // Out of sight
    if (nx < -100 || nx > width + 100 || ny < -100 || ny > height + 100) return;

    const rate = counter.value <= branches ? 0.8 : 0.5;
    if (Math.random() < rate) steps.push(() => step(nx, ny, rad1, counter));
    if (Math.random() < rate) steps.push(() => step(nx, ny, rad2, counter));
  };

  const frame = (): void => {
    const current = steps;
    steps = [];
    if (!current.length) return;

    // About half of the branches wait a frame, so they don't all grow at the same speed
    current.forEach((grow) => {
      if (Math.random() < 0.5) steps.push(grow);
      else grow();
    });

    request = requestAnimationFrame(frame);
  };

  steps = [
    () => step(randomMiddle() * width, -5, r90),
    () => step(randomMiddle() * width, height + 5, -r90),
    () => step(-5, randomMiddle() * height, 0),
    () => step(width + 5, randomMiddle() * height, r180),
  ];
  if (width < 500) steps = steps.slice(0, 2);
  request = requestAnimationFrame(frame);

  return () => cancelAnimationFrame(request);
}
