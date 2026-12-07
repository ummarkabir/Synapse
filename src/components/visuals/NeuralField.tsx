"use client";

import { useEffect, useRef } from "react";

import { ScrollTrigger } from "@/lib/motion/gsap";
import { isFinePointer, isLowPowerDevice, prefersReducedMotion } from "@/lib/motion/hooks";
import { cn } from "@/lib/cn";
import { NeuralRenderer, type NeuralOptions } from "@/lib/visuals/neural";

type Variant = "hero" | "band";

const layouts: Record<Variant, NeuralOptions["layout"]> = {
  hero: (w, h) =>
    w >= 1024
      ? { cx: w * 0.64, cy: h * 0.44, size: Math.min(w * 0.23, h * 0.36) }
      : w >= 640
        ? { cx: w * 0.55, cy: h * 0.36, size: Math.min(w * 0.27, h * 0.26) }
        : { cx: w * 0.5, cy: h * 0.33, size: Math.min(w * 0.3, h * 0.2) },
  band: (w, h) => ({ cx: w * 0.5, cy: h * 0.5, size: Math.max(w * 0.3, 260) }),
};

type NeuralFieldProps = {
  variant?: Variant;
  tone?: "dark" | "light";
  className?: string;
  seed?: number;
  /** Disperse and fade the network as its section scrolls out of view. */
  scrollFade?: boolean;
  /** Accessible description; the canvas is otherwise decorative. */
  label?: string;
};

/**
 * Interactive neural network visual. Pauses whenever it is off-screen or the tab is
 * hidden, scales its density to the device, and renders a single still frame for
 * reduced-motion users.
 */
export function NeuralField({ variant = "hero", tone = "dark", className, seed = 7, scrollFade = false, label }: NeuralFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;

    const reduced = prefersReducedMotion();
    const lowPower = isLowPowerDevice();
    const small = window.innerWidth < 768;
    const base = variant === "hero" ? 230 : 110;
    const count = Math.round(base * (small ? 0.55 : 1) * (lowPower ? 0.65 : 1));

    let renderer: NeuralRenderer;
    try {
      renderer = new NeuralRenderer(canvas, {
        shape: variant === "hero" ? "cloud" : "band",
        count,
        seed,
        tone,
        layout: layouts[variant],
        interactive: !reduced && isFinePointer(),
        impulseRate: lowPower ? 1.2 : variant === "hero" ? 2.6 : 1.8,
      });
    } catch {
      return; // Canvas unavailable: the visual is decorative, so degrade silently.
    }

    const dprCap = lowPower ? 1.25 : 2;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      renderer.resize(rect.width, rect.height, Math.min(window.devicePixelRatio || 1, dprCap));
      if (reduced) renderer.frame(0, false);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    if (reduced) {
      renderer.frame(0, false);
      return () => ro.disconnect();
    }

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      renderer.frame(dt, true);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (raf || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        if (visible) start();
        else stop();
      },
      { rootMargin: "100px" },
    );
    io.observe(canvas);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);

    // Pointer: listen on the host section so content above the canvas still responds.
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = canvas.getBoundingClientRect();
      renderer.setPointer(e.clientX - r.left, e.clientY - r.top, true);
    };
    const onLeave = () => renderer.setPointer(0, 0, false);
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || (e.target as Element).closest("a,button,input,textarea,select")) return;
      const r = canvas.getBoundingClientRect();
      renderer.fireAt(e.clientX - r.left, e.clientY - r.top, 4);
    };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointerdown", onDown);

    let trigger: ScrollTrigger | undefined;
    if (scrollFade) {
      trigger = ScrollTrigger.create({
        trigger: host,
        start: "top top",
        end: "bottom top",
        onUpdate: (self) => {
          renderer.progress = self.progress;
        },
      });
    }

    start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      trigger?.kill();
      document.removeEventListener("visibilitychange", onVisibility);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointerdown", onDown);
    };
  }, [variant, tone, seed, scrollFade]);

  return (
    <canvas
      ref={canvasRef}
      className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
