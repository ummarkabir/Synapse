import { createHash } from "node:crypto";
import type { Metadata } from "next";

import { CompanyDetailsEditor } from "@/components/admin/CompanyDetailsEditor";
import { SaveFeedback } from "@/components/admin/SaveFeedback";
import { PageHeader } from "@/components/admin/PageHeader";
import { getCompanyForEdit } from "@/lib/admin/company";
import { requireAdmin } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Synapse details" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function DetailsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const company = await getCompanyForEdit();
  const version = createHash("sha1").update(JSON.stringify(company)).digest("hex").slice(0, 12);
  return (
    <>
      <PageHeader title="Synapse details" description="Synapse’s own positioning, contact details, social profiles and legal entity." />
      <SaveFeedback searchParams={sp} saved={sp.saved ? "Changes saved." : null} live="They are live on the website." />
      <CompanyDetailsEditor key={version} company={company} />
    </>
  );
}
