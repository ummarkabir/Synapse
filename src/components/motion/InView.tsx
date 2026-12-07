"use client";

import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";

/**
 * Sets data-art-play="on" once the element scrolls into view, which starts
 * CSS-driven draw-in effects inside it.
 */
export function InView({
  as = "div",
  children,
  className,
  style,
  ...rest
}: {
  as?: ElementType;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  [key: `data-${string}`]: string | undefined;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          el.setAttribute("data-art-play", "on");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -20% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const Tag = as;
  return (
    <Tag ref={ref} className={className} style={style} data-art-play="" {...rest}>
      {children}
    </Tag>
  );
}
