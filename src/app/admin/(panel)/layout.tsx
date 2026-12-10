import Link from "next/link";
import type { ReactNode } from "react";

import { Wordmark } from "@/components/brand/Logo";
import { AdminNav } from "@/components/admin/AdminNav";
import { logoutAction } from "@/lib/admin/actions";
import { requireAdmin } from "@/lib/admin/session";
import { saveTarget } from "@/lib/admin/store";

/** Signed-in admin frame: sidebar navigation and the working area. */
export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin();
  const target = await saveTarget();
  return (
    <div className="lg:grid lg:min-h-svh lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only-focusable left-4 top-4 z-[80] rounded-full bg-carbon px-5 py-3 font-medium text-offwhite">
        Skip to content
      </a>
      <header data-theme="dark" className="flex flex-col lg:sticky lg:top-0 lg:h-svh">
        <div className="flex items-center justify-between gap-4 px-6 pb-4 pt-5 lg:pb-6 lg:pt-7">
          <Link href="/admin" className="flex items-center gap-2.5 text-[1.125rem]">
            <Wordmark />
            <span className="label text-mute">Admin</span>
          </Link>
          <form action={logoutAction} className="lg:hidden">
            <button type="submit" className="rounded-full border border-line-strong px-3.5 py-2 text-[0.8125rem] hover:border-offwhite">
              Sign out
            </button>
          </form>
        </div>
        <AdminNav />
        <div className="mt-auto hidden space-y-4 border-t border-line px-6 py-6 text-[0.875rem] lg:block">
          <div>
            <p className="label text-mute">Signed in as</p>
            <p className="mt-1 truncate" title={session.email}>
              {session.email}
            </p>
          </div>
          <div>
            <p className="label text-mute">Saves to</p>
            <p className="mt-1 truncate" title={target.kind === "github" ? [target.repo, target.branch].filter(Boolean).join(" · ") : undefined}>
              {target.kind === "github" ? (target.branch ? `GitHub · ${target.branch}` : "GitHub") : "This copy’s files"}
            </p>
          </div>
          <p>
            <a href="/" target="_blank" rel="noopener noreferrer" className="link-inline">
              View website<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
          <form action={logoutAction}>
            <button type="submit" className="rounded-full border border-line-strong px-4 py-2 hover:border-offwhite">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="min-w-0 px-5 py-8 outline-none sm:px-8 lg:px-12 lg:py-12">
        <div className="mx-auto max-w-[78rem]">{children}</div>
      </main>
    </div>
  );
}
