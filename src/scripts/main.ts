import contextCursor from "@/lib/contextCursor";

// The custom cursor needs a real mouse; touch screens keep the native behaviour
const mq = window.matchMedia("(min-width: 640px) and (hover: hover) and (pointer: fine)");
if (mq.matches) {
	contextCursor({
		radius: 25,
		transitionSpeed: 0.1,
	});
	document.documentElement.classList.add("has-custom-cursor");
}
