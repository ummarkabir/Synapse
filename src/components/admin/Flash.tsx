import { cn } from "@/lib/cn";

/** One-off confirmation after a redirect (e.g. ?saved=1). */
export function Flash({ message, tone = "success" }: { message: string | null; tone?: "success" | "info" }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className={cn(
        "mb-6 flex items-start gap-3 rounded-[var(--radius-panel)] border px-5 py-4 text-[0.9375rem]",
        tone === "success" ? "border-[#9ccc7a] bg-[#eef8e6] text-[#1f4d0a]" : "border-line bg-white text-carbon",
      )}
    >
      <svg viewBox="0 0 16 16" className="mt-[0.2em] size-4 shrink-0" aria-hidden="true" focusable="false">
        <circle cx="8" cy="8" r="7.25" fill="currentColor" />
        <path d="m4.8 8.3 2.1 2.1 4.3-4.6" fill="none" stroke="#fff" strokeWidth="1.6" />
      </svg>
      <p>{message}</p>
    </div>
  );
}
