import { cn } from "@/lib/cn";

/**
 * Synapse mark: two terminals separated by a cleft, bridged by a single impulse.
 * The impulse dot is the only element that uses Neural Green.
 */
export function SynapseMark({ className, animated = false }: { className?: string; animated?: boolean }) {
  return (
    <svg viewBox="0 0 32 20" className={cn("h-[0.9em] w-auto overflow-visible", className)} aria-hidden="true" focusable="false">
      <path d="M2 10a8 8 0 0 1 8-8h1.5v16H10a8 8 0 0 1-8-8Z" fill="currentColor" />
      <path d="M30 10a8 8 0 0 1-8 8h-1.5V2H22a8 8 0 0 1 8 8Z" fill="currentColor" />
      <circle cx="16" cy="10" r="2.1" fill="var(--color-neural)" className={animated ? "synapse-impulse" : undefined} />
    </svg>
  );
}

/** Mark and wordmark lock-up. */
export function Wordmark({ className, animated }: { className?: string; animated?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-[0.38em] font-medium tracking-[-0.04em]", className)}>
      <SynapseMark animated={animated} />
      <span>Synapse</span>
    </span>
  );
}
