import { createHash } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DeleteZone } from "@/components/admin/DeleteZone";
import { EcosystemEditor } from "@/components/admin/EcosystemEditor";
import { Flash } from "@/components/admin/Flash";
import { PageHeader } from "@/components/admin/PageHeader";
import { ui } from "@/components/admin/styles";
import { deleteEcosystemAction } from "@/lib/admin/actions";
import { getEcosystemForEdit } from "@/lib/admin/ecosystem";
import { projectOptions } from "@/lib/admin/options";
import { requireAdmin } from "@/lib/admin/session";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const entry = getEcosystemForEdit(slug);
  return { title: entry ? `Edit ${entry.name}` : "Profile not found" };
}

export default async function EditEcosystemPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await requireAdmin();
  const { slug } = await params;
  const sp = await searchParams;
  const entry = getEcosystemForEdit(slug);
  if (!entry) notFound();

  const version = createHash("sha1").update(JSON.stringify(entry)).digest("hex").slice(0, 12);
  const saved =
    sp.saved === "new"
      ? `${entry.name} has been added.${entry.published ? " It is now on the website." : " It is hidden until you choose to show it on the website."}`
      : sp.saved
        ? `Changes saved.${entry.published ? " They are live on the website." : " This profile is hidden from the website."}`
        : null;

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
      <Flash message={saved} />
      <EcosystemEditor key={version} entry={entry} originalSlug={entry.slug} projects={projectOptions()} />
      <DeleteZone
        action={deleteEcosystemAction}
        slug={entry.slug}
        name={entry.name}
        description="Removes the profile and its page from the website. The related company in Our Work is not affected."
      />
    </>
  );
}
