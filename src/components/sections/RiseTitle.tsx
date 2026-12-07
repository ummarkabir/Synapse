import type { ElementType } from "react";

import { cn } from "@/lib/cn";

/**
 * Headline whose words rise from behind individual masks on first paint.
 * Pure CSS (works without JavaScript) and the full text remains a single string
 * for assistive technology.
 */
export function RiseTitle({
  text,
  as: Tag = "h1",
  className,
  delay = 0.1,
  id,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  delay?: number;
  id?: string;
}) {
  const words = text.split(" ");
  return (
    <Tag id={id} className={cn("display", className)} aria-label={text}>
      {words.map((word, i) => (
        <span key={i} aria-hidden="true" className="rise-word">
          <span style={{ animationDelay: `${delay + i * 0.06}s` }}>{word}</span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </Tag>
  );
}
