import { createHash } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DeleteZone } from "@/components/admin/DeleteZone";
import { SaveFeedback } from "@/components/admin/SaveFeedback";
import { PageHeader } from "@/components/admin/PageHeader";
import { ProjectEditor } from "@/components/admin/ProjectEditor";
import { ui } from "@/components/admin/styles";
import { deleteProjectAction } from "@/lib/admin/actions";
import { ecosystemForProject } from "@/lib/admin/ecosystem";
import { capabilityOptions } from "@/lib/admin/options";
import { getProjectForEdit } from "@/lib/admin/projects";
import { requireAdmin } from "@/lib/admin/session";
import { maxUploadBytes } from "@/lib/admin/uploads";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectForEdit(slug);
  return { title: project ? `Edit ${project.client}` : "Company not found" };
}

export default async function EditCompanyPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await requireAdmin();
  const { slug } = await params;
  const sp = await searchParams;
  const project = await getProjectForEdit(slug);
  if (!project) notFound();

  // Remount the editor whenever the saved content changes, so it always starts from the file.
  const version = createHash("sha1").update(JSON.stringify(project)).digest("hex").slice(0, 12);
  const saved =
    sp.saved === "new"
      ? `${project.client} has been added.${project.published ? "" : " It stays hidden until you choose to show it on the website."}`
      : sp.saved
        ? `Changes saved.${project.published ? "" : " This company is hidden from the website."}`
        : null;
  const live = project.published ? (sp.saved === "new" ? "It is now on the website." : "They are live on the website.") : undefined;

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/admin/companies" className={ui.link}>
            ← Companies
          </Link>
        }
        title={project.client}
        description={project.category}
      />
      <SaveFeedback searchParams={sp} saved={saved} live={live} />
      <ProjectEditor
        key={version}
        project={project}
        originalSlug={project.slug}
        capabilities={await capabilityOptions()}
        uploadLimit={maxUploadBytes()}
        linkedEcosystem={(await ecosystemForProject(project.slug)).map((e) => ({ slug: e.slug, name: e.name }))}
      />
      <DeleteZone
        action={deleteProjectAction}
        slug={project.slug}
        name={project.client}
        description="Removes the company, its stage and its case study from the website. Uploaded screenshots stay in public/uploads. To take it off the website temporarily, hide it instead."
      />
    </>
  );
}
