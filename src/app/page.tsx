import { Capabilities } from "@/components/home/Capabilities";
import { Ecosystem } from "@/components/home/Ecosystem";
import { Hero } from "@/components/home/Hero";
import { Manifesto } from "@/components/home/Manifesto";
import { SelectedWork } from "@/components/home/SelectedWork";
import { getCapabilitiesFile, getCompany, getEcosystem, getProjects } from "@/lib/content";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({ path: "/" });

export default function HomePage() {
  const company = getCompany();
  const projects = getProjects().filter((p) => p.featured);
  return (
    <>
      <Hero company={company} />
      <Manifesto />
      <SelectedWork projects={projects} />
      <Capabilities data={getCapabilitiesFile()} />
      <Ecosystem entries={getEcosystem()} />
    </>
  );
}
