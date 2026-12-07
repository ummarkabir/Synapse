"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Hides the closing call to action on pages where it would be redundant (contact). */
export function FooterCta({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/contact") return null;
  return <>{children}</>;
}
