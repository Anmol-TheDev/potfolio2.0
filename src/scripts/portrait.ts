import { drawSquare, drawWithDots, reducedMotion } from "./particles";

const card = document.querySelector<HTMLElement>("#about")!;
const photo = card.querySelector("img")!;
const frame = card.querySelector("figure")!;

// The canvas covers the whole card, so dots can fly past the picture
const SCALE = 2;
const paint = () => {
  const { left, top, width, height } = card.getBoundingClientRect();
  const place = frame.getBoundingClientRect();
  const x = (place.left - left) * SCALE;
  const y = (place.top - top) * SCALE;
  const size = place.width * SCALE;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * SCALE);
  canvas.height = Math.round(height * SCALE);
  const pen = canvas.getContext("2d")!;
  pen.beginPath();
  pen.roundRect(x, y, size, size, 16 * SCALE);
  pen.clip();
  drawSquare(pen, photo, x, y, size);

  return {
    imageSrc: canvas.toDataURL(),
    width: canvas.width,
    height: canvas.height,
    particleGap: Math.max(3, Math.round(size / 64)),
  };
};

async function start() {
  await photo.decode();
  const { fx, settle, update } = await drawWithDots(card.querySelector<HTMLElement>(".dots")!, {
    ...paint(),
    mouseForce: 26,
  });

  // Grey until the card is hovered, like the photo on larger screens
  const large = matchMedia("(min-width: 640px)");
  const tint = () =>
    fx.updateConfig({ filter: large.matches && !card.matches(":hover") ? "grayscale" : "none" });
  tint();
  card.addEventListener("pointerenter", tint);
  card.addEventListener("pointerleave", tint);

  // Fly in on arrival, but start in place when someone moves between pages
  if (document.documentElement.classList.contains("returning")) settle();
  else {
    for (const dot of fx.particles) {
      dot.x = Math.random() * fx.canvas.width;
      dot.y = Math.random() * fx.canvas.height;
    }
    // Draws right away, so the photo never swaps to an old frame
    fx.startAnimation();
  }
  card.classList.add("has-dots");

  const size = () => `${card.offsetWidth}x${card.offsetHeight}, ${frame.offsetWidth}x${frame.offsetLeft}`;
  let drawn = size();
  const watch = new ResizeObserver(() => {
    // The photo is hidden while printing
    if (!frame.offsetWidth || size() === drawn) return;
    drawn = size();
    update(paint());
  });
  watch.observe(card);
  watch.observe(frame);
}

if (!reducedMotion) start();
