import { drawWithDots, reducedMotion } from "./particles";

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
  // The same square crop that object-cover gives the photo
  const side = Math.min(photo.naturalWidth, photo.naturalHeight);
  pen.drawImage(
    photo,
    (photo.naturalWidth - side) / 2,
    (photo.naturalHeight - side) * 0.29,
    side,
    side,
    x,
    y,
    size,
    size,
  );

  return {
    imageSrc: canvas.toDataURL(),
    width: canvas.width,
    height: canvas.height,
    particleGap: Math.max(3, Math.round(size / 64)),
  };
};

async function start() {
  await photo.decode();
  const { fx, update } = await drawWithDots(card.querySelector<HTMLElement>(".dots")!, {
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
  const returning = document.documentElement.classList.contains("returning");
  fx.particles.forEach((dot, i) => {
    const home = fx.origins[i];
    dot.x = returning ? home.x : Math.random() * fx.canvas.width;
    dot.y = returning ? home.y : Math.random() * fx.canvas.height;
  });
  // Draws right away, so the photo never swaps to an old frame
  fx.startAnimation();
  card.classList.add("has-dots");

  const size = () => `${card.offsetWidth}x${card.offsetHeight}`;
  let drawn = size();
  new ResizeObserver(() => {
    // The photo is hidden while printing
    if (!frame.offsetWidth || size() === drawn) return;
    drawn = size();
    update(paint());
  }).observe(card);
}

if (!reducedMotion) start();
