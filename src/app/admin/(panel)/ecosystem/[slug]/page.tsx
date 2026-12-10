import { createHash } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DeleteZone } from "@/components/admin/DeleteZone";
import { EcosystemEditor } from "@/components/admin/EcosystemEditor";
import { SaveFeedback } from "@/components/admin/SaveFeedback";
import { PageHeader } from "@/components/admin/PageHeader";
import { ui } from "@/components/admin/styles";
import { deleteEcosystemAction } from "@/lib/admin/actions";
import { getEcosystemForEdit } from "@/lib/admin/ecosystem";
import { projectOptions } from "@/lib/admin/options";
import { requireAdmin } from "@/lib/admin/session";
import { maxUploadBytes } from "@/lib/admin/uploads";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getEcosystemForEdit(slug);
  return { title: entry ? `Edit ${entry.name}` : "Profile not found" };
}

export default async function EditEcosystemPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await requireAdmin();
  const { slug } = await params;
  const sp = await searchParams;
  const entry = await getEcosystemForEdit(slug);
  if (!entry) notFound();

  const version = createHash("sha1").update(JSON.stringify(entry)).digest("hex").slice(0, 12);
  const saved =
    sp.saved === "new"
      ? `${entry.name} has been added.${entry.published ? "" : " It stays hidden until you choose to show it on the website."}`
      : sp.saved
        ? `Changes saved.${entry.published ? "" : " This profile is hidden from the website."}`
        : null;
  const live = entry.published ? (sp.saved === "new" ? "It is now on the website." : "They are live on the website.") : undefined;

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/admin/ecosystem" className={ui.link}>
            ← Ecosystem
          </Link>
        }
        title={entry.name}
        description={entry.category ?? undefined}
      />
      <SaveFeedback searchParams={sp} saved={saved} live={live} />
      <EcosystemEditor key={version} entry={entry} originalSlug={entry.slug} projects={await projectOptions()} uploadLimit={maxUploadBytes()} />
      <DeleteZone
        action={deleteEcosystemAction}
        slug={entry.slug}
        name={entry.name}
        description="Removes the profile and its page from the website. The related company in Our Work is not affected."
      />
    </>
  );
}
