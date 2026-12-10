import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s — Synapse Admin" },
  robots: { index: false, follow: false, nocache: true },
};

/** The admin area: a light working surface, separate from the public site's frame. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="light" className="min-h-svh text-[0.9375rem]">
      {children}
    </div>
  );
}
