import { SiteChrome } from "@/components/layout/SiteChrome";
import { ButtonLink } from "@/components/ui/Button";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { Pathway } from "@/components/visuals/Pathway";

export const metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

/** Rendered outside the (site) layout, so it brings the site's frame with it. */
export default function NotFound() {
  return (
    <SiteChrome>
      <section data-theme="dark" className="relative flex min-h-[90svh] items-end">
        <div className="shell pb-20 pt-40">
          <SectionLabel>Error 404</SectionLabel>
          <h1 className="display text-display mt-8 max-w-[12ch]">This connection doesn&rsquo;t exist.</h1>
          <div className="mt-12 flex max-w-xl items-center gap-4" aria-hidden="true">
            <span className="label text-mute">You</span>
            <Pathway className="flex-1" />
            <span className="label text-mute">?</span>
          </div>
          <p className="text-lead mt-12 max-w-[36ch] text-mute">
            The page you were looking for has moved or never existed. Let&rsquo;s get you back on a known path.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <ButtonLink href="/">Back to home</ButtonLink>
            <ButtonLink href="/work" variant="outline">
              See our work
            </ButtonLink>
          </div>
        </div>
      </section>
    </SiteChrome>
  );
}
