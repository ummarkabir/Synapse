import { createHash } from "node:crypto";
import type { Metadata } from "next";

import { CompanyDetailsEditor } from "@/components/admin/CompanyDetailsEditor";
import { Flash } from "@/components/admin/Flash";
import { PageHeader } from "@/components/admin/PageHeader";
import { getCompanyForEdit } from "@/lib/admin/company";
import { requireAdmin } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Synapse details" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function DetailsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const company = getCompanyForEdit();
  const version = createHash("sha1").update(JSON.stringify(company)).digest("hex").slice(0, 12);
  return (
    <>
      <PageHeader title="Synapse details" description="Synapse’s own positioning, contact details, social profiles and legal entity." />
      <Flash message={sp.saved ? "Changes saved. They are live on the website." : null} />
      <CompanyDetailsEditor key={version} company={company} />
    </>
  );
}
