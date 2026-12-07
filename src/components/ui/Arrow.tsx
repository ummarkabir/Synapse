import { cn } from "@/lib/cn";

type Direction = "right" | "up-right" | "down" | "left";

const rotation: Record<Direction, string> = {
  right: "",
  "up-right": "-rotate-45",
  down: "rotate-90",
  left: "rotate-180",
};

/** Hairline arrow used across links and calls to action. */
export function Arrow({ direction = "right", className }: { direction?: Direction; className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={cn("h-[0.85em] w-[0.85em] shrink-0", rotation[direction], className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 10h13M11 4.5 16.5 10 11 15.5" strokeLinecap="square" />
    </svg>
  );
}
