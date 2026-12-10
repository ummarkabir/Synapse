import type { Metadata } from "next";
import Link from "next/link";

import { SaveFeedback } from "@/components/admin/SaveFeedback";
import { PageHeader } from "@/components/admin/PageHeader";
import { chipTone, ui } from "@/components/admin/styles";
import { displayDomain } from "@/components/work/ProjectStage";
import { moveProjectAction, setProjectFlagAction } from "@/lib/admin/actions";
import { listAllProjects } from "@/lib/admin/projects";
import { requireAdmin } from "@/lib/admin/session";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Companies" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function Arrow({ up }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 12 12" className="size-3.5" aria-hidden="true" focusable="false">
      <path d={up ? "M6 10V2M2.5 5.5 6 2l3.5 3.5" : "M6 2v8M2.5 6.5 6 10l3.5-3.5"} fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export default async function CompaniesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const projects = await listAllProjects();

  return (
    <>
      <PageHeader
        title="Companies"
        description="The companies Synapse works with. Each one has a stage on the home page and in Our Work, and its own case study page. The order here is the order on the website."
        actions={
          <Link href="/admin/companies/new" className={ui.button}>
            <span aria-hidden="true">+</span> Add a company
          </Link>
        }
      />
      <SaveFeedback
        searchParams={sp}
        saved={sp.saved === "deleted" ? "Company deleted." : sp.saved ? "Change saved." : null}
        live={sp.saved === "deleted" ? "It has been removed from the website." : "It is live on the website."}
      />

      {projects.length ? (
        <ol className="space-y-3" aria-label="Companies, in website order">
          {projects.map((p, i) => {
            const domain = displayDomain(p.liveUrl);
            const pending = p.review.status === "confirmed" ? 0 : p.review.pending.length;
            return (
              <li key={p.slug} className={cn(ui.card, "flex flex-wrap items-center gap-x-6 gap-y-4 p-4 sm:p-5")}>
                <div className="flex min-w-[15rem] flex-1 items-center gap-4">
                  <span className="hidden w-6 shrink-0 text-right font-mono sm:block text-[0.8125rem] tabular-nums text-mute" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span
                    aria-hidden="true"
                    className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg text-[1.25rem] font-medium"
                    style={{ background: p.theme.background, color: p.theme.foreground }}
                  >
                    {(p.client || p.title).charAt(0)}
                    <span className="absolute bottom-1.5 right-1.5 size-1.5 rounded-full" style={{ background: p.theme.accent }} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[1.0625rem] font-medium leading-snug">
                      <Link href={`/admin/companies/${p.slug}`} className="hover:underline">
                        {p.client}
                      </Link>
                    </h2>
                    <p className="truncate text-[0.875rem] text-mute">
                      {[p.category, domain].filter(Boolean).join(" · ")}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Status">
                      <li className={cn(ui.chip, p.published ? chipTone.live : chipTone.hidden)}>{p.published ? "Shown on website" : "Hidden"}</li>
                      {p.featured ? <li className={cn(ui.chip, chipTone.home)}>On the home page</li> : null}
                      {pending ? <li className={cn(ui.chip, chipTone.pending)}>{pending} to confirm</li> : null}
                    </ul>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <form action={setProjectFlagAction}>
                    <input type="hidden" name="slug" value={p.slug} />
                    <input type="hidden" name="flag" value="published" />
                    <input type="hidden" name="value" value={String(!p.published)} />
                    <button type="submit" className={ui.buttonSmall}>
                      {p.published ? "Hide" : "Show"}
                      <span className="sr-only"> {p.client} {p.published ? "from" : "on"} the website</span>
                    </button>
                  </form>
                  <form action={setProjectFlagAction}>
                    <input type="hidden" name="slug" value={p.slug} />
                    <input type="hidden" name="flag" value="featured" />
                    <input type="hidden" name="value" value={String(!p.featured)} />
                    <button type="submit" className={ui.buttonSmall}>
                      {p.featured ? "Remove from home" : "Add to home"}
                      <span className="sr-only"> page: {p.client}</span>
                    </button>
                  </form>
                  <span className="flex gap-1">
                    <form action={moveProjectAction}>
                      <input type="hidden" name="slug" value={p.slug} />
                      <input type="hidden" name="direction" value="up" />
                      <button type="submit" className={ui.iconButton} disabled={i === 0} aria-label={`Move ${p.client} up`}>
                        <Arrow up />
                      </button>
                    </form>
                    <form action={moveProjectAction}>
                      <input type="hidden" name="slug" value={p.slug} />
                      <input type="hidden" name="direction" value="down" />
                      <button type="submit" className={ui.iconButton} disabled={i === projects.length - 1} aria-label={`Move ${p.client} down`}>
                        <Arrow />
                      </button>
                    </form>
                  </span>
                  <Link href={`/admin/companies/${p.slug}`} className={ui.buttonSmallPrimary}>
                    Edit<span className="sr-only"> {p.client}</span>
                  </Link>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className={cn(ui.card, "text-center")}>
          <p className="text-mute">No companies yet.</p>
          <Link href="/admin/companies/new" className={cn(ui.button, "mt-4")}>
            Add the first company
          </Link>
        </div>
      )}
    </>
  );
}
