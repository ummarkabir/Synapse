import { cn } from "@/lib/cn";

/**
 * Small uppercase section label: index, node and name.
 * e.g. 01 ● Philosophy
 */
export function SectionLabel({
  index,
  children,
  className,
  as: Tag = "p",
}: {
  index?: string;
  children: React.ReactNode;
  className?: string;
  as?: "p" | "span" | "h2" | "div";
}) {
  return (
    <Tag className={cn("label flex items-center gap-3 text-mute", className)}>
      {index ? <span className="tabular-nums text-fg">{index}</span> : null}
      <span aria-hidden="true" className="node-dot" />
      <span>{children}</span>
    </Tag>
  );
}
