"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { ui } from "@/components/admin/styles";
import { cn } from "@/lib/cn";

/**
 * Shown when an admin page can't load its content, for example when GitHub can't be
 * reached. The specific reason is on the dashboard; production builds hide error details here.
 */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    console.error(error);
    heading.current?.focus();
  }, [error]);

  return (
    <div role="alert" className={cn(ui.card, "max-w-[44rem]")}>
      <h1 ref={heading} tabIndex={-1} className={cn(ui.h1, "outline-none")}>
        This page couldn’t be loaded
      </h1>
      <p className="mt-3 text-mute">
        The website’s content couldn’t be read just now. If the admin area saves to GitHub, GitHub may be unreachable or its settings may need
        attention. The dashboard explains what’s wrong.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => retry()} className={ui.button}>
          Try again
        </button>
        <Link href="/admin" className={ui.buttonSecondary}>
          Go to the dashboard
        </Link>
      </div>
    </div>
  );
}
