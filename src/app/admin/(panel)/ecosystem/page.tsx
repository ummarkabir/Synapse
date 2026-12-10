import type { Metadata } from "next";
import Link from "next/link";

import { SaveFeedback } from "@/components/admin/SaveFeedback";
import { PageHeader } from "@/components/admin/PageHeader";
import { chipTone, ui } from "@/components/admin/styles";
import { displayDomain } from "@/components/work/ProjectStage";
import { moveEcosystemAction, setEcosystemPublishedAction } from "@/lib/admin/actions";
import { listAllEcosystem } from "@/lib/admin/ecosystem";
import { requireAdmin } from "@/lib/admin/session";
import { cn } from "@/lib/cn";
import { relationshipTypes } from "@/lib/content/schema";

export const metadata: Metadata = { title: "Ecosystem" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function EcosystemAdminPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const entries = await listAllEcosystem();

  return (
    <>
      <PageHeader
        title="Ecosystem"
        description="Products, ventures and partners connected to Synapse. Each profile appears in the ecosystem section of the home page and has its own page."
        actions={
          <Link href="/admin/ecosystem/new" className={ui.button}>
            <span aria-hidden="true">+</span> Add a profile
          </Link>
        }
      />
      <SaveFeedback
        searchParams={sp}
        saved={sp.saved === "deleted" ? "Profile deleted." : sp.saved ? "Change saved." : null}
        live={sp.saved === "deleted" ? "It has been removed from the website." : "It is live on the website."}
      />

      {entries.length ? (
        <ol className="space-y-3" aria-label="Ecosystem profiles, in website order">
          {entries.map((e, i) => {
            const pending = e.review.status === "confirmed" ? 0 : e.review.pending.length;
            return (
              <li key={e.slug} className={cn(ui.card, "flex flex-wrap items-center gap-x-6 gap-y-4 p-4 sm:p-5")}>
                <div className="flex min-w-[15rem] flex-1 items-center gap-4">
                  <span
                    aria-hidden="true"
                    className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg text-[1.25rem] font-medium"
                    style={{ background: e.identity.background, color: e.identity.foreground }}
                  >
                    {e.name.charAt(0)}
                    <span className="absolute bottom-1.5 right-1.5 size-1.5 rounded-full" style={{ background: e.identity.accent }} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[1.0625rem] font-medium leading-snug">
                      <Link href={`/admin/ecosystem/${e.slug}`} className="hover:underline">
                        {e.name}
                      </Link>
                    </h2>
                    <p className="truncate text-[0.875rem] text-mute">
                      {[relationshipTypes[e.relationship.type].label, displayDomain(e.url)].filter(Boolean).join(" · ")}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Status">
                      <li className={cn(ui.chip, e.published ? chipTone.live : chipTone.hidden)}>{e.published ? "Shown on website" : "Hidden"}</li>
                      {pending ? <li className={cn(ui.chip, chipTone.pending)}>{pending} to confirm</li> : null}
                    </ul>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <form action={setEcosystemPublishedAction}>
                    <input type="hidden" name="slug" value={e.slug} />
                    <input type="hidden" name="value" value={String(!e.published)} />
                    <button type="submit" className={ui.buttonSmall}>
                      {e.published ? "Hide" : "Show"}
                      <span className="sr-only"> {e.name} {e.published ? "from" : "on"} the website</span>
                    </button>
                  </form>
                  <span className="flex gap-1">
                    {(["up", "down"] as const).map((direction) => (
                      <form key={direction} action={moveEcosystemAction}>
                        <input type="hidden" name="slug" value={e.slug} />
                        <input type="hidden" name="direction" value={direction} />
                        <button
                          type="submit"
                          className={ui.iconButton}
                          disabled={direction === "up" ? i === 0 : i === entries.length - 1}
                          aria-label={`Move ${e.name} ${direction}`}
                        >
                          <svg viewBox="0 0 12 12" className="size-3.5" aria-hidden="true" focusable="false">
                            <path d={direction === "up" ? "M6 10V2M2.5 5.5 6 2l3.5 3.5" : "M6 2v8M2.5 6.5 6 10l3.5-3.5"} fill="none" stroke="currentColor" strokeWidth="1.6" />
                          </svg>
                        </button>
                      </form>
                    ))}
                  </span>
                  <Link href={`/admin/ecosystem/${e.slug}`} className={ui.buttonSmallPrimary}>
                    Edit<span className="sr-only"> {e.name}</span>
                  </Link>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className={cn(ui.card, "text-center")}>
          <p className="text-mute">No ecosystem profiles yet.</p>
        </div>
      )}
    </>
  );
}
