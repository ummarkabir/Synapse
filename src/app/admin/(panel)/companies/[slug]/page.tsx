import { createHash } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DeleteZone } from "@/components/admin/DeleteZone";
import { Flash } from "@/components/admin/Flash";
import { PageHeader } from "@/components/admin/PageHeader";
import { ProjectEditor } from "@/components/admin/ProjectEditor";
import { ui } from "@/components/admin/styles";
import { deleteProjectAction } from "@/lib/admin/actions";
import { ecosystemForProject } from "@/lib/admin/ecosystem";
import { capabilityOptions } from "@/lib/admin/options";
import { getProjectForEdit } from "@/lib/admin/projects";
import { requireAdmin } from "@/lib/admin/session";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const project = getProjectForEdit(slug);
  return { title: project ? `Edit ${project.client}` : "Company not found" };
}

export default async function EditCompanyPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await requireAdmin();
  const { slug } = await params;
  const sp = await searchParams;
  const project = getProjectForEdit(slug);
  if (!project) notFound();

  // Remount the editor whenever the saved content changes, so it always starts from the file.
  const version = createHash("sha1").update(JSON.stringify(project)).digest("hex").slice(0, 12);
  const saved =
    sp.saved === "new"
      ? `${project.client} has been added.${project.published ? " It is now on the website." : " It is hidden until you choose to show it on the website."}`
      : sp.saved
        ? `Changes saved.${project.published ? " They are live on the website." : " This company is hidden from the website."}`
        : null;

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
      <Flash message={saved} />
      <ProjectEditor
        key={version}
        project={project}
        originalSlug={project.slug}
        capabilities={capabilityOptions()}
        linkedEcosystem={ecosystemForProject(project.slug).map((e) => ({ slug: e.slug, name: e.name }))}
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
