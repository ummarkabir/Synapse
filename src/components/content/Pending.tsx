import type { ReactNode } from "react";

import { reviewMode } from "@/lib/env";
import type { Review } from "@/lib/content/schema";

/** True when `field` (or one of its parents) is listed as pending confirmation. */
export function isPending(review: Review | undefined, field: string) {
  if (!review || review.status === "confirmed") return false;
  return review.pending.some((p) => field === p || field.startsWith(`${p}.`) || p.startsWith(`${field}.`));
}

type PendingProps = {
  review: Review | undefined;
  field: string;
  children: ReactNode;
  className?: string;
  /** Render as an inline element (for text spans). */
  inline?: boolean;
};

/**
 * Marks unverified business information. In content review mode the wrapped content
 * gets a dashed outline and a "To confirm" tag; otherwise it renders untouched.
 */
export function Pending({ review, field, children, className, inline }: PendingProps) {
  if (!reviewMode || !isPending(review, field)) {
    return className ? (
      inline ? <span className={className}>{children}</span> : <div className={className}>{children}</div>
    ) : (
      <>{children}</>
    );
  }
  const Tag = inline ? "span" : "div";
  return (
    <Tag className={`review-flag relative ${className ?? ""}`} data-pending={field}>
      {children}
      <span
        className="label pointer-events-none absolute -top-3 right-0 z-10 rounded-[3px] bg-[#ffaa3c] px-1.5 py-0.5 text-[0.625rem] text-carbon"
        aria-hidden="true"
      >
        To confirm
      </span>
    </Tag>
  );
}

/** Small banner explaining review mode, shown once per page when active. */
export function ReviewBanner() {
  if (!reviewMode) return null;
  return (
    <div
      role="note"
      className="label fixed bottom-3 right-3 z-[60] max-w-[13rem] rounded-md bg-[#ffaa3c] px-2.5 py-1.5 text-[0.5625rem] leading-snug text-carbon shadow-sm"
    >
      Content review mode — dashed outlines mark unverified information.
    </div>
  );
}
