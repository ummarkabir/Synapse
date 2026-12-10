import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/admin/PageHeader";
import { ProjectEditor } from "@/components/admin/ProjectEditor";
import { ui } from "@/components/admin/styles";
import { capabilityOptions } from "@/lib/admin/options";
import { newProjectTemplate } from "@/lib/admin/projects";
import { requireAdmin } from "@/lib/admin/session";
import { maxUploadBytes } from "@/lib/admin/uploads";

export const metadata: Metadata = { title: "Add a company" };

export default async function NewCompanyPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/admin/companies" className={ui.link}>
            ← Companies
          </Link>
        }
        title="Add a company"
        description="New companies start hidden, so you can complete them before they appear on the website."
      />
      <ProjectEditor
        project={newProjectTemplate()}
        originalSlug={null}
        capabilities={await capabilityOptions()}
        linkedEcosystem={[]}
        uploadLimit={maxUploadBytes()}
      />
    </>
  );
}
