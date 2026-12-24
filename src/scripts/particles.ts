import {
  createParticleCanvas,
  type ParticleCanvas,
  type ParticleCanvasOptions,
} from "package-particlefx";

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

// The library has these at runtime, but its types leave them out
type Particles = ParticleCanvas & {
  canvas: HTMLCanvasElement;
  particles: Dot[];
  origins: { x: number; y: number }[];
  mouse: { active: boolean };
  animationId: number | null;
  startAnimation(): void;
  stopAnimation(): void;
};

export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Draws an image with ParticleFX. The dots only move while someone plays with
 * them, so an open tab doesn't keep the processor busy.
 */
export async function drawWithDots(box: HTMLElement, options: ParticleCanvasOptions) {
  const fx = createParticleCanvas(box, {
    particleShape: "circle",
    gravity: 0.1,
    noise: 2,
    clickStrength: 0,
    ...options,
  }) as Particles;
  let timer: ReturnType<typeof setTimeout>;
  let check = 0;

  const wake = () => {
    clearTimeout(timer);
    cancelAnimationFrame(check);
    fx.updateConfig({ noise: 2 });
    if (!fx.animationId) fx.startAnimation();
  };

  const stopWhenHome = () => {
    const home = fx.particles.every(
      ({ x, y }, i) => x === fx.origins[i].x && y === fx.origins[i].y,
    );
    if (home) fx.stopAnimation();
    else check = requestAnimationFrame(stopWhenHome);
  };

  const rest = () => {
    clearTimeout(timer);
    cancelAnimationFrame(check);
    timer = setTimeout(() => {
      // A finger never "leaves" the canvas, so let go of the pointer here
      fx.mouse.active = false;
      // Without noise every dot settles exactly in its place
      fx.updateConfig({ noise: 0 });
      stopWhenHome();
    }, 1200);
  };

  // Blows the dots away from a point. They fly home by themselves
  const push = (x: number, y: number) => {
    for (const dot of fx.particles) {
      const dx = dot.x - x;
      const dy = dot.y - y;
      const distance = Math.hypot(dx, dy) || 1;
      const force = (8 + Math.random() * 26) * Math.min(1, 90 / distance + 0.3);
      dot.vx += (dx / distance) * force;
      dot.vy += (dy / distance) * force;
    }
  };

  box.addEventListener("pointerenter", wake);
  box.addEventListener("pointerleave", rest);
  box.addEventListener("click", ({ clientX, clientY }) => {
    const { left, top, width } = box.getBoundingClientRect();
    const scale = fx.canvas.width / width;
    push((clientX - left) * scale, (clientY - top) * scale);
  });

  // The library builds its dots once the image has loaded
  while (!fx.getParticleCount()) await new Promise(requestAnimationFrame);
  rest();

  return {
    fx,
    update(next: ParticleCanvasOptions) {
      fx.updateConfig(next);
      wake();
      rest();
    },
    scatter() {
      wake();
      push(fx.canvas.width / 2, fx.canvas.height / 2);
      rest();
    },
  };
}
