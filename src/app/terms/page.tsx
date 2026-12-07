import Link from "next/link";

import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { getCompany } from "@/lib/content";
import { breadcrumbJsonLd, jsonLdScript, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Terms of Use",
  description: "The terms that apply to your use of the Synapse website.",
  path: "/terms",
});

export default function TermsPage() {
  const company = getCompany();
  const legal = company.legal;
  const operator = legal.entityName ?? company.name;

  const sections: LegalSection[] = [
    {
      id: "about",
      title: "About these terms",
      body: (
        <p>
          These terms apply to your use of this website, which is operated by {operator}. By using the website you agree to them. If
          you do not agree, please do not use the website.
        </p>
      ),
    },
    {
      id: "use",
      title: "Using the website",
      body: (
        <>
          <p>You may use this website for lawful purposes only. You must not:</p>
          <ul>
            <li>attempt to gain unauthorised access to the website, its servers or any connected systems;</li>
            <li>introduce malicious code or interfere with the website&rsquo;s operation;</li>
            <li>use automated means to submit enquiries or extract content.</li>
          </ul>
        </>
      ),
    },
    {
      id: "ip",
      title: "Intellectual property",
      body: (
        <>
          <p>
            The design, text, graphics and code of this website belong to Synapse or its licensors. You may view and share pages for
            personal, non-commercial purposes, but may not reproduce them otherwise without our permission.
          </p>
          <p>
            Client and partner names, websites and brand assets shown in our work and ecosystem sections belong to their respective
            owners and are shown to describe work Synapse has carried out or organisations it is connected with.
          </p>
        </>
      ),
    },
    {
      id: "information",
      title: "Information on this website",
      body: (
        <p>
          Content on this website is provided for general information. We work to keep it accurate and current but do not guarantee
          that it is complete or free from error, and it does not constitute an offer or professional advice.
        </p>
      ),
    },
    {
      id: "enquiries",
      title: "Enquiries",
      body: (
        <p>
          Submitting an enquiry does not create a contract or any obligation on either side. Any work is subject to a separate written
          agreement. Personal information you send is handled under our <Link href="/privacy">Privacy Policy</Link>.
        </p>
      ),
    },
    {
      id: "links",
      title: "Links to other websites",
      body: (
        <p>
          This website links to external websites, including those of our clients. We are not responsible for their content or
          privacy practices.
        </p>
      ),
    },
    {
      id: "liability",
      title: "Liability",
      body: (
        <p>
          To the extent permitted by law, we are not liable for any loss arising from your use of, or inability to use, this website.
          Nothing in these terms limits liability for death or personal injury caused by negligence, for fraud, or for any other
          liability that cannot be limited by law.
        </p>
      ),
    },
    {
      id: "changes",
      title: "Changes",
      body: <p>We may revise these terms at any time. The version published on this page applies to your use of the website.</p>,
    },
    ...(legal.jurisdiction
      ? [
          {
            id: "law",
            title: "Governing law",
            body: (
              <p>
                These terms are governed by the laws of {legal.jurisdiction}, and the courts of {legal.jurisdiction} have
                jurisdiction over any dispute.
              </p>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Terms of Use", path: "/terms" }])) }}
      />
      <LegalPage label="Legal" title="Terms of Use" updated={legal.lastUpdated} sections={sections} />
    </>
  );
}
