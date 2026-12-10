import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type FlashProps = {
  message: ReactNode | null;
  tone?: "success" | "info" | "error";
  link?: { href: string; label: string } | null;
};

/** One-off confirmation or problem after a redirect (e.g. ?saved=1, ?error=conflict). */
export function Flash({ message, tone = "success", link }: FlashProps) {
  if (!message) return null;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "mb-6 flex items-start gap-3 rounded-[var(--radius-panel)] border px-5 py-4 text-[0.9375rem]",
        tone === "success" && "border-[#9ccc7a] bg-[#eef8e6] text-[#1f4d0a]",
        tone === "info" && "border-line bg-white text-carbon",
        tone === "error" && "border-[#e2a29c] bg-[#fff6f5] text-[#8f1d17]",
      )}
    >
      <svg viewBox="0 0 16 16" className="mt-[0.2em] size-4 shrink-0" aria-hidden="true" focusable="false">
        <circle cx="8" cy="8" r="7.25" fill="currentColor" />
        {tone === "error" ? (
          <path d="M8 4.2v4.6M8 10.9v.9" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
        ) : (
          <path d="m4.8 8.3 2.1 2.1 4.3-4.6" fill="none" stroke="#fff" strokeWidth="1.6" />
        )}
      </svg>
      <p>
        {message}
        {link ? (
          <>
            {" "}
            <a href={link.href} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">
              {link.label}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </>
        ) : null}
      </p>
    </div>
  );
}
