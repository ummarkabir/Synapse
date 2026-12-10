import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Wordmark } from "@/components/brand/Logo";
import { LoginForm } from "@/components/admin/LoginForm";
import { ui } from "@/components/admin/styles";
import { getAdminConfig } from "@/lib/admin/config";
import { getAdminSession, safeAdminPath } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Sign in" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminLoginPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  if (await getAdminSession()) redirect("/admin");
  const config = getAdminConfig();
  const next = safeAdminPath(typeof sp.next === "string" ? sp.next : "/admin");

  return (
    <main id="main" className="grid min-h-svh place-items-center px-5 py-12">
      <div className="w-full max-w-[26rem]">
        <p className="mb-8 flex items-center gap-3 text-[1.375rem]">
          <Wordmark />
          <span className="label rounded-full border border-line-strong px-2.5 py-1 text-mute">Admin</span>
        </p>
        <div className={ui.card}>
          <h1 className={ui.h2}>Sign in</h1>
          {config.enabled ? (
            <>
              <p className="mt-1.5 text-mute">Manage the companies, ecosystem and details shown on the Synapse website.</p>
              {sp.signedOut ? (
                <p role="status" className="mt-5 rounded-lg bg-paper-2 px-4 py-3 text-[0.9375rem]">
                  You’ve been signed out.
                </p>
              ) : null}
              <div className="mt-6">
                <LoginForm next={next} />
              </div>
            </>
          ) : (
            <div className="mt-4 space-y-4 text-[0.9375rem]">
              <p className="rounded-lg bg-[#fff1df] px-4 py-3 text-[#6b3a00]">
                <strong className="font-semibold">The admin area isn’t set up yet.</strong> {config.reason}
              </p>
              <p>To set it up, open a terminal in the website’s folder and run:</p>
              <pre className="overflow-x-auto rounded-lg bg-carbon px-4 py-3 font-mono text-[0.875rem] text-offwhite">npm run admin:setup</pre>
              <p className="text-mute">It asks for an email address and password, saves them securely, and then you restart the site.</p>
            </div>
          )}
        </div>
        <p className="mt-6 text-center text-[0.875rem] text-mute">
          <Link href="/" className={ui.link}>
            Back to the website
          </Link>
        </p>
      </div>
    </main>
  );
}
