"use client";

import { useLenis } from "@/components/motion/SmoothScroll";
import { Arrow } from "@/components/ui/Arrow";

export function BackToTop() {
  const lenis = useLenis();
  return (
    <button
      type="button"
      onClick={() => {
        if (lenis) lenis.scrollTo(0, { duration: 1.6 });
        else window.scrollTo({ top: 0 });
        document.getElementById("main")?.focus({ preventScroll: true });
      }}
      className="label group -my-3 inline-flex items-center gap-2 py-3 text-mute transition-colors hover:text-fg"
    >
      Back to top
      <Arrow className="-rotate-90 transition-transform group-hover:-translate-y-0.5" />
    </button>
  );
}
