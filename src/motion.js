import { useLayoutEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Cards slide up and fade in as they scroll into view (GSAP ScrollTrigger).
 * - selector: what to animate; scroller: the scrolling box (default: the page).
 * - Each element animates once. Elements already shown stay put on re-render,
 *   so a toggle or a data reload never makes the list flash.
 * - Off when the device asks for reduced motion.
 */
export function useReveal(selector, deps, { scroller, y = 26, stagger = 0.06 } = {}) {
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const items = gsap.utils.toArray(selector).filter((el) => !el.dataset.revealed);
      if (!items.length) return;
      const box = scroller ? document.querySelector(scroller) : undefined;
      items.forEach((el) => (el.dataset.revealed = "1"));
      gsap.set(items, { autoAlpha: 0, y });
      const triggers = ScrollTrigger.batch(items, {
        scroller: box || undefined,
        start: "top 98%",
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.55, ease: "power3.out", stagger, overwrite: true, clearProps: "transform,opacity,visibility" }),
      });
      ScrollTrigger.refresh();
      return () => {
        triggers.forEach((t) => t.kill());
        // if we leave before they appeared, don't leave anything invisible
        gsap.set(items, { clearProps: "transform,opacity,visibility" });
      };
    });
    return () => mm.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
