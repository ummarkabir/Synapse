import type { Metadata } from "next";
import Link from "next/link";

import { EcosystemEditor } from "@/components/admin/EcosystemEditor";
import { PageHeader } from "@/components/admin/PageHeader";
import { ui } from "@/components/admin/styles";
import { newEcosystemTemplate } from "@/lib/admin/ecosystem";
import { projectOptions } from "@/lib/admin/options";
import { requireAdmin } from "@/lib/admin/session";
import { maxUploadBytes } from "@/lib/admin/uploads";

export const metadata: Metadata = { title: "Add an ecosystem profile" };

export default async function NewEcosystemPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/admin/ecosystem" className={ui.link}>
            ← Ecosystem
          </Link>
        }
        title="Add an ecosystem profile"
        description="New profiles start hidden, with the relationship marked “To confirm”."
      />
      <EcosystemEditor entry={newEcosystemTemplate()} originalSlug={null} projects={await projectOptions()} uploadLimit={maxUploadBytes()} />
    </>
  );
}
