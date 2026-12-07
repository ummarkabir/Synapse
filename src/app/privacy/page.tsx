import Link from "next/link";

import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { getCompany } from "@/lib/content";
import { breadcrumbJsonLd, jsonLdScript, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Privacy Policy",
  description: "How Synapse collects, uses and protects personal information submitted through this website.",
  path: "/privacy",
});

export default function PrivacyPage() {
  const company = getCompany();
  const legal = company.legal;
  const operator = legal.entityName ?? company.name;
  const contactEmail = legal.privacyContact ?? company.contact.email;
  const analytics = Boolean(process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN);
  const turnstile = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  const contactLine = contactEmail ? (
    <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
  ) : (
    <Link href="/contact">our contact form</Link>
  );

  const sections: LegalSection[] = [
    {
      id: "who-we-are",
      title: "Who we are",
      body: (
        <>
          <p>
            This website is operated by {operator}
            {legal.registrationNumber ? `, registered under number ${legal.registrationNumber}` : ""}
            {legal.registeredAddress ? `, whose registered address is ${legal.registeredAddress}` : ""}. In this policy,
            &ldquo;Synapse&rdquo;, &ldquo;we&rdquo; and &ldquo;us&rdquo; refer to the operator of this website.
          </p>
          <p>
            We are the controller of the personal information described in this policy and we process it in accordance with the UK
            General Data Protection Regulation (UK GDPR) and the Data Protection Act 2018.
          </p>
        </>
      ),
    },
    {
      id: "information",
      title: "Information we collect",
      body: (
        <>
          <p>When you send an enquiry through our contact form, we collect the information you choose to provide:</p>
          <ul>
            <li>your full name, company and email address;</li>
            <li>your phone number and indicative budget, if you provide them;</li>
            <li>the nature of your enquiry, the type of project and your project description.</li>
          </ul>
          <p>
            Our hosting provider automatically processes limited technical information, such as IP addresses and browser details,
            to deliver the website securely and protect it from abuse.
          </p>
          {analytics ? (
            <p>
              We use privacy-friendly, cookieless analytics to understand how the website is used in aggregate. It does not use
              cookies and does not identify individual visitors.
            </p>
          ) : null}
        </>
      ),
    },
    {
      id: "use",
      title: "How we use your information",
      body: (
        <ul>
          <li>to read and respond to your enquiry;</li>
          <li>to prepare information or proposals you have asked for;</li>
          <li>to keep a record of our correspondence;</li>
          <li>to protect our website and services from spam, fraud and misuse.</li>
        </ul>
      ),
    },
    {
      id: "lawful-basis",
      title: "Lawful basis",
      body: (
        <p>
          We process enquiry information to take steps at your request before entering into a contract (Article 6(1)(b) UK GDPR)
          and for our legitimate interests in responding to enquiries and operating a secure website (Article 6(1)(f)). We do not
          use your information for marketing without your separate consent.
        </p>
      ),
    },
    {
      id: "sharing",
      title: "Who we share it with",
      body: (
        <>
          <p>We do not sell your information. We share it only with service providers who help us operate this website:</p>
          <ul>
            <li>our website hosting provider;</li>
            <li>our email delivery provider, which transmits enquiries to our team;</li>
            {turnstile ? <li>Cloudflare, which provides spam protection for the contact form;</li> : null}
            {analytics ? <li>our cookieless analytics provider.</li> : null}
          </ul>
          <p>
            Where a provider processes information outside the UK, we rely on appropriate safeguards such as the UK International
            Data Transfer Agreement or adequacy regulations.
          </p>
        </>
      ),
    },
    {
      id: "retention",
      title: "How long we keep it",
      body: (
        <p>
          We keep enquiry correspondence for up to 24 months after our last contact with you, unless it becomes part of an ongoing
          working relationship, in which case it is retained for as long as that relationship requires.
        </p>
      ),
    },
    {
      id: "rights",
      title: "Your rights",
      body: (
        <>
          <p>
            You have the right to access, correct or erase your personal information, to restrict or object to its processing and to
            data portability. To exercise any of these rights, contact us via {contactLine}.
          </p>
          <p>
            You also have the right to complain to the Information Commissioner&rsquo;s Office (ICO) at{" "}
            <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noopener noreferrer">
              ico.org.uk
            </a>
            .
          </p>
        </>
      ),
    },
    {
      id: "cookies",
      title: "Cookies",
      body: (
        <p>
          This website does not set advertising or tracking cookies. If we introduce any non-essential cookies in the future, we
          will ask for your consent first and update this policy.
        </p>
      ),
    },
    {
      id: "security",
      title: "Security",
      body: (
        <p>
          Information submitted through this website is transmitted over an encrypted connection and handled only by people and
          services that need it to respond to you.
        </p>
      ),
    },
    {
      id: "changes",
      title: "Changes to this policy",
      body: <p>We may update this policy from time to time. The date at the top of the page shows when it was last revised.</p>,
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Privacy Policy", path: "/privacy" }])) }}
      />
      <LegalPage label="Legal" title="Privacy Policy" updated={legal.lastUpdated} sections={sections} />
    </>
  );
}
