import { TweenLite } from "gsap";
import { getMoveIndex, isElHasProperty, getStyleProp } from "../chunks";
import propNames from "../propNames";

const contextMode = (
  cursor: HTMLElement,
  props: CProps,
  interactElements: NodeListOf<Element>
) => {
  const parallaxSpeed = {
    cursor: props.parallaxIndex,
    target: props.parallaxIndex * 1.5,
  };
  // GSAP takes over an element's own translate, rotate and scale when it moves the element. What
  // the visitor moved with the editor would jump then, and while editing nothing should wobble
  const isEditing = () => document.documentElement.classList.contains("editing");
  const isMoved = (target: HTMLElement) => {
    const { translate, rotate, scale } = getComputedStyle(target);
    return [translate, rotate, scale].some((value) => value !== "none");
  };
  const canWobble = (target: HTMLElement) => !isEditing() && !isMoved(target);
  let isHovered: boolean = false;
  let cursorTarget: HTMLElement = null;

  const moveCursor = (e: MouseEvent) => {
    // If element is not hovered
    if (!isHovered) {
      TweenLite.to(cursor, props.transitionSpeed, {
        x: e.clientX - props.radius / 2,
        y: e.clientY - props.radius / 2,
      });
      // If eleemnt is hovered
    } else {
      const borderRadius = Number(
        window.getComputedStyle(cursorTarget).borderRadius.slice(0, -2) as any
      );
      // For "LIFT" mode
      if (isElHasProperty(cursorTarget, propNames.lift)) {
        if (canWobble(cursorTarget)) TweenLite.to(cursorTarget, props.transitionSpeed, {
          x: getMoveIndex(
            e.clientX,
            cursorTarget.getBoundingClientRect().left,
            cursorTarget.clientWidth,
            parallaxSpeed.target
          ),
          y: getMoveIndex(
            e.clientY,
            cursorTarget.getBoundingClientRect().top,
            cursorTarget.clientHeight,
            parallaxSpeed.target
          ),
          scale: 1.1,
          boxShadow: getStyleProp("--ghost-shadow"),
        });
        TweenLite.to(cursor, props.transitionSpeed, {
          filter: "blur(8px)",
          x:
            cursorTarget.getBoundingClientRect().left +
            (e.clientX -
              cursorTarget.getBoundingClientRect().left -
              cursorTarget.clientWidth / 2) /
              parallaxSpeed.cursor,
          y:
            cursorTarget.getBoundingClientRect().top +
            (e.clientY -
              cursorTarget.getBoundingClientRect().top -
              cursorTarget.clientHeight / 2) /
              parallaxSpeed.cursor,
          backgroundImage: `radial-gradient(circle at ${
            e.clientX - cursorTarget.getBoundingClientRect().left
          }px ${
            e.clientY - cursorTarget.getBoundingClientRect().top
          }px, rgba(255,255,255,0.4), rgba(255,255,255,0))`,
        });
        // For default "PARALLAX" mode
      } else {
        TweenLite.to(cursor, props.transitionSpeed, {
          x:
            cursorTarget.getBoundingClientRect().left -
            (isElHasProperty(cursorTarget, propNames.noPadding)
              ? null
              : props.hoverPadding) +
            (isElHasProperty(cursorTarget, propNames.noParallax)
              ? 0
              : (e.clientX -
                  cursorTarget.getBoundingClientRect().left -
                  cursorTarget.clientWidth / 2) /
                parallaxSpeed.cursor),
          y:
            cursorTarget.getBoundingClientRect().top -
            (isElHasProperty(cursorTarget, propNames.noPadding)
              ? null
              : props.hoverPadding) +
            (isElHasProperty(cursorTarget, propNames.noParallax)
              ? 0
              : (e.clientY -
                  cursorTarget.getBoundingClientRect().top -
                  cursorTarget.clientHeight / 2) /
                parallaxSpeed.cursor),
          borderRadius:
            borderRadius *
            (isElHasProperty(cursorTarget, propNames.noPadding) ? 1 : 1.5),
          width:
            cursorTarget.clientWidth +
            (isElHasProperty(cursorTarget, propNames.noPadding)
              ? null
              : props.hoverPadding * 2),
          height:
            cursorTarget.clientHeight +
            (isElHasProperty(cursorTarget, propNames.noPadding)
              ? null
              : props.hoverPadding * 2),
        });
        // For "NO PARALLAX" property
        if (!isElHasProperty(cursorTarget, propNames.noParallax) && canWobble(cursorTarget)) {
          TweenLite.to(cursorTarget, props.transitionSpeed, {
            x: -getMoveIndex(
              e.clientX,
              cursorTarget.getBoundingClientRect().left,
              cursorTarget.clientWidth,
              parallaxSpeed.target
            ),
            y: -getMoveIndex(
              e.clientY,
              cursorTarget.getBoundingClientRect().top,
              cursorTarget.clientHeight,
              parallaxSpeed.target
            ),
          });
        }
      }
    }
  };

  const handleMouseOver = (e: MouseEvent) => {
    if (isEditing()) return;
    isHovered = true;
    cursorTarget = e.target as HTMLElement;
    const borderRadius = Number(
      window.getComputedStyle(cursorTarget).borderRadius.slice(0, -2) as any
    );

    if (isElHasProperty(cursorTarget, propNames.lift)) {
      cursor.classList.add("c-cursor-lift_active");
      TweenLite.to(cursor, props.transitionSpeed, {
        borderRadius: borderRadius,
        width: cursorTarget.clientWidth,
        height: cursorTarget.clientHeight,
        scale: 1.1,
      });
    } else {
      cursor.classList.add("c-cursor_active");
    }
  };

  const handleMouseOut = (e: MouseEvent) => {
    isHovered = false;
    cursor.classList.remove("c-cursor_active");
    cursor.classList.remove("c-cursor-lift_active");

    TweenLite.to(cursor, props.transitionSpeed, {
      x: e.clientX - props.radius / 2,
      y: e.clientY - props.radius / 2,
      width: props.radius,
      height: props.radius,
      borderRadius: "100px",
      scale: 1,
      backgroundImage: "none",
      filter: "blur(0px)",
    });
    if (!cursorTarget || isMoved(cursorTarget)) return;
    TweenLite.to(cursorTarget, props.transitionSpeed, {
      x: 0,
      y: 0,
      scale: 1,
      boxShadow: "0 7px 15px rgba(0,0,0,0.0)",
    });
  };

  // Event listeners
  document.addEventListener("mousewheel", (e: WheelEvent) => {
    handleMouseOut(e);
  });

  document.addEventListener("mousemove", (e: MouseEvent) => {
    moveCursor(e);
  });

  interactElements.forEach((item) => {
    item.addEventListener("mouseenter", (e: MouseEvent) => {
      handleMouseOver(e);
    });
  });

  interactElements.forEach((item) => {
    item.addEventListener("mouseleave", (e: MouseEvent) => {
      handleMouseOut(e);
    });
  });
};

export default contextMode;
