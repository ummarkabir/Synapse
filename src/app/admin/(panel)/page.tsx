import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/admin/PageHeader";
import { chipTone, ui } from "@/components/admin/styles";
import { getCompanyForEdit } from "@/lib/admin/company";
import { listAllEcosystem } from "@/lib/admin/ecosystem";
import { companyReviewFields, ecosystemReviewFields, projectReviewFields } from "@/lib/admin/fields";
import { getGitHubSetting, repoUrl } from "@/lib/admin/github";
import { listAllProjects } from "@/lib/admin/projects";
import { requireAdmin } from "@/lib/admin/session";
import { saveTarget, StoreError } from "@/lib/admin/store";
import { cn } from "@/lib/cn";
import type { Review } from "@/lib/content/schema";

export const metadata: Metadata = { title: "Dashboard" };

const pendingOf = (review: Review) => (review.status === "confirmed" ? [] : review.pending);

/** Where changes go, in plain words, with any problem in the settings. */
async function SavingNote({ problem }: { problem?: string | null }) {
  const target = await saveTarget();
  const setting = getGitHubSetting();
  const issue = problem ?? (target.kind === "github" ? target.problem : null);
  return (
    <section
      aria-labelledby="saving-title"
      className={cn(ui.card, issue ? "border-2 border-[#b3261e] bg-[#fff6f5]" : "bg-paper-2/60")}
      role={issue ? "alert" : undefined}
    >
      <h2 id="saving-title" className={cn("font-medium", issue && "text-[#8f1d17]")}>
        {issue ? "Changes can’t be saved" : "How saving works"}
      </h2>
      {issue ? <p className="mt-2 text-[0.9375rem] leading-relaxed">{issue}</p> : null}
      {target.kind === "github" ? (
        <p className="mt-2 text-[0.875rem] leading-relaxed text-mute">
          Changes are saved to GitHub, in <span className="font-mono text-carbon">{target.repo}</span> on{" "}
          {target.branch ? (
            <>
              the <span className="font-mono text-carbon">{target.branch}</span> branch
            </>
          ) : (
            "its default branch"
          )}
          , one commit per change (uploaded images included). Your host
          rebuilds the live website from there, which usually takes a few minutes.
          {setting?.ok ? (
            <>
              {" "}
              <a href={`${repoUrl(setting.config)}/commits${target.branch ? `/${target.branch}` : ""}`} target="_blank" rel="noopener noreferrer" className="link-inline text-carbon">
                See recent changes<span className="sr-only"> on GitHub (opens in a new tab)</span>
              </a>
            </>
          ) : null}
        </p>
      ) : (
        <p className="mt-2 text-[0.875rem] leading-relaxed text-mute">
          Changes are written to the <span className="font-mono text-carbon">content</span> folder of this copy of the website, and uploads to{" "}
          <span className="font-mono text-carbon">public/uploads</span>. They appear on this site straight away. To update another copy (for example
          your live site), copy those folders across or redeploy from this one, or set the admin area up to save to GitHub.
        </p>
      )}
    </section>
  );
}

export default async function AdminDashboard() {
  await requireAdmin();
  let projects, ecosystem, company;
  try {
    [projects, ecosystem, company] = await Promise.all([listAllProjects(), listAllEcosystem(), getCompanyForEdit()]);
  } catch (error) {
    if (!(error instanceof StoreError)) throw error;
    return (
      <>
        <PageHeader title="Dashboard" description="Manage the companies, ecosystem and details shown on the Synapse website." />
        <div className="max-w-[44rem]">
          <SavingNote problem={error.message} />
        </div>
      </>
    );
  }

  const shown = projects.filter((p) => p.published);
  const onHome = shown.filter((p) => p.featured);

  const toConfirm = [
    ...projects.map((p) => ({ name: p.client, kind: "Company", href: `/admin/companies/${p.slug}`, fields: pendingOf(p.review), labels: projectReviewFields as Record<string, string> })),
    ...ecosystem.map((e) => ({ name: e.name, kind: "Ecosystem", href: `/admin/ecosystem/${e.slug}`, fields: pendingOf(e.review), labels: ecosystemReviewFields as Record<string, string> })),
    { name: "Synapse details", kind: "Synapse", href: "/admin/details", fields: pendingOf(company.review), labels: companyReviewFields as Record<string, string> },
  ].filter((item) => item.fields.length);
  const pendingTotal = toConfirm.reduce((sum, item) => sum + item.fields.length, 0);

  const stats = [
    { label: "Companies", value: projects.length, detail: `${shown.length} shown · ${projects.length - shown.length} hidden`, href: "/admin/companies" },
    { label: "On the home page", value: onHome.length, detail: "In “Ideas made real”", href: "/admin/companies" },
    { label: "Ecosystem profiles", value: ecosystem.length, detail: `${ecosystem.filter((e) => e.published).length} shown`, href: "/admin/ecosystem" },
    { label: "Waiting for confirmation", value: pendingTotal, detail: `Across ${toConfirm.length} ${toConfirm.length === 1 ? "entry" : "entries"}`, href: "#to-confirm" },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Manage the companies, ecosystem and details shown on the Synapse website."
        actions={
          <>
            <Link href="/admin/companies/new" className={ui.button}>
              <span aria-hidden="true">+</span> Add a company
            </Link>
            <a href="/" target="_blank" rel="noopener noreferrer" className={ui.buttonSecondary}>
              View website<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </>
        }
      />

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label}>
            <Link href={s.href} className={cn(ui.card, "block h-full transition-colors hover:border-carbon/40")}>
              <span className="block font-medium tabular-nums text-[2.5rem] leading-none tracking-[-0.04em]">{s.value}</span>
              <span className="mt-3 block font-medium">{s.label}</span>
              <span className="mt-0.5 block text-[0.875rem] text-mute">{s.detail}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-10 grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section id="to-confirm" aria-labelledby="to-confirm-title" className={cn(ui.card, "scroll-mt-6")}>
          <h2 id="to-confirm-title" className={ui.h2}>
            Waiting for confirmation
          </h2>
          <p className="mt-1.5 max-w-[60ch] text-mute">
            Information marked “To confirm” hasn’t been verified with the business yet. Check each item, then untick it in the editor.
          </p>
          {toConfirm.length ? (
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {toConfirm.map((item) => (
                <li key={item.href} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 py-4">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {item.name} <span className="ml-1 text-[0.8125rem] font-normal text-mute">{item.kind}</span>
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {item.fields.slice(0, 8).map((f) => (
                        <li key={f} className={cn(ui.chip, chipTone.pending)}>
                          {item.labels[f] ?? f}
                        </li>
                      ))}
                      {item.fields.length > 8 ? <li className={cn(ui.chip, chipTone.hidden)}>and {item.fields.length - 8} more</li> : null}
                    </ul>
                  </div>
                  <Link href={item.href} className={ui.buttonSmall}>
                    Review<span className="sr-only"> {item.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 rounded-lg bg-[#eef8e6] px-4 py-3 text-[#1f4d0a]">Everything has been confirmed.</p>
          )}
        </section>

        <aside className="space-y-6">
          <section aria-labelledby="companies-title" className={ui.card}>
            <h2 id="companies-title" className={ui.h2}>
              Companies
            </h2>
            <ol className="mt-4 space-y-2">
              {projects.map((p) => (
                <li key={p.slug} className="flex items-center gap-3">
                  <span aria-hidden="true" className="size-3 shrink-0 rounded-full border border-line" style={{ background: p.theme.background }} />
                  <Link href={`/admin/companies/${p.slug}`} className="min-w-0 flex-1 truncate hover:underline">
                    {p.client}
                  </Link>
                  <span className={cn(ui.chip, p.published ? chipTone.live : chipTone.hidden)}>{p.published ? "Shown" : "Hidden"}</span>
                </li>
              ))}
            </ol>
            <Link href="/admin/companies" className={cn(ui.link, "mt-5 inline-block text-[0.9375rem]")}>
              Manage companies
            </Link>
          </section>

          <SavingNote />
        </aside>
      </div>
    </>
  );
}
