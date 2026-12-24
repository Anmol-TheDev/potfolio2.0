// The carousel I built for Aether UI: https://github.com/pantharshit007/aether-ui/pull/40
// Changed for this site: images bring their own alt text, classes you pass in
// replace the preset's, and the animations are in ThemeCarousel.astro.
import { cn } from "@/lib/utils";

export interface TiltedCarouselProps {
  images: { src: string; alt: string }[];
  className?: string;
  rowClassName?: string;
  imageClassName?: string;
  speed?: number;
  rows?: number;
  multiplier?: number;
  direction?: "left" | "right" | "alternate";
  pauseOnHover?: boolean;
  preset?: keyof typeof PRESETS;
}

const PRESETS = {
  default: {
    className: "h-[800px] bg-black",
    rowClassName: "gap-4",
    imageClassName: "h-64 w-48 rounded-2xl shadow-2xl",
  },
  compact: {
    className: "h-[600px] bg-black",
    rowClassName: "gap-2",
    imageClassName: "h-48 w-36 rounded-xl shadow-lg",
  },
  spacious: {
    className: "h-[1000px] bg-black",
    rowClassName: "gap-6",
    imageClassName: "h-80 w-60 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)]",
  },
  dramatic: {
    className: "h-[900px] bg-black",
    rowClassName: "gap-5",
    imageClassName: "h-72 w-52 rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.6)]",
  },
};

const ANIMATIONS = {
  left: "scroll-left",
  right: "scroll-right",
  alternate: "scroll-bidirectional",
};

export function TiltedCarousel({
  images,
  preset = "default",
  className = PRESETS[preset].className,
  rowClassName = PRESETS[preset].rowClassName,
  imageClassName = PRESETS[preset].imageClassName,
  speed = 30,
  rows = 4,
  multiplier = 6,
  direction = "alternate",
  pauseOnHover = false,
}: TiltedCarouselProps) {
  const duplicatedImages = Array.from({ length: multiplier }, () => images).flat();
  const imagesPerRow = Math.ceil(duplicatedImages.length / rows);
  const imageRows = Array.from({ length: rows }, (_, rowIndex) =>
    duplicatedImages.slice(rowIndex * imagesPerRow, (rowIndex + 1) * imagesPerRow),
  );

  return (
    <div
      className={cn("relative w-full overflow-hidden", className)}
      style={{ perspective: "1000px" }}
    >
      <div
        className="absolute inset-0 -top-60 flex flex-col gap-4 py-8"
        style={{
          transform: "rotateX(25deg) rotateY(-15deg) rotateZ(5deg)",
          transformStyle: "preserve-3d",
        }}
      >
        {imageRows.map((rowImages, rowIndex) => (
          <div
            key={rowIndex}
            className={cn(
              "carousel-row flex shrink-0",
              rowClassName,
              pauseOnHover && "hover:![animation-play-state:paused]",
            )}
            style={{
              animation:
                speed > 0
                  ? `${ANIMATIONS[direction]} ${speed}s linear infinite ${direction === "alternate" ? "alternate" : ""}`
                  : "none",
              animationDelay: `${rowIndex * -3}s`,
            }}
          >
            {[...rowImages, ...rowImages].map(({ src, alt }, imageIndex) => (
              <div
                key={`${rowIndex}-${imageIndex}`}
                className={cn("relative shrink-0 overflow-hidden", imageClassName)}
                style={{ transform: "translateZ(20px)" }}
              >
                <img src={src} alt={alt} className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
