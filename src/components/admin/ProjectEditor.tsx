"use client";

import Link from "next/link";
import { useState } from "react";

import { saveProjectAction } from "@/lib/admin/actions";
import { projectReviewFields, slugify } from "@/lib/admin/fields";
import { projectFilters, type MediaImage, type Project } from "@/lib/content/schema";
import { cn } from "@/lib/cn";

import { ProjectStage } from "@/components/work/ProjectStage";

import { getIn, useEditor } from "./form/context";
import { EditorForm, EditorSection } from "./form/editor";
import { CheckboxGroup, ConfirmToggle, SwitchField, TextField } from "./form/fields";
import { ImageField } from "./form/image";
import { PairList, StringList } from "./form/lists";
import { ThemeFields } from "./form/theme";
import { ReviewFields } from "./form/review";
import { chipTone, ui } from "./styles";

type Option = { value: string; label: string; description?: string };

type ProjectEditorProps = {
  project: Project;
  originalSlug: string | null;
  capabilities: Option[];
  linkedEcosystem: { slug: string; name: string }[];
  /** Largest image the server accepts, in bytes. */
  uploadLimit: number;
};

const sections = [
  ["company", "Company"],
  ["visibility", "Where it appears"],
  ["design", "Stage design"],
  ["media", "Screenshots"],
  ["case-study", "Case study"],
  ["seo", "Search engines"],
  ["review", "Review"],
] as const;

const labels: Record<string, string> = {
  form: "Form",
  client: "Company name",
  title: "Project title",
  slug: "Page address",
  industry: "Industry",
  category: "Category",
  year: "Year",
  liveUrl: "Live website",
  summary: "Summary",
  filters: "Our Work filters",
  capabilities: "Capabilities",
  theme: "Stage design",
  "theme.background": "Background colour",
  "theme.foreground": "Text colour",
  "theme.accent": "Accent colour",
  "theme.pattern": "Pattern",
  "media.desktop": "Desktop screenshot",
  "media.mobile": "Mobile screenshot",
  "media.gallery": "Extra screenshot",
  "caseStudy.overview.company": "About the company",
  "caseStudy.overview.project": "About the project",
  "caseStudy.objectives": "Objectives",
  "caseStudy.challenges": "Challenges",
  "caseStudy.contribution": "Synapse’s contribution",
  "caseStudy.approach.intro": "Approach introduction",
  "caseStudy.approach.steps": "Approach steps",
  "caseStudy.features": "Key features",
  "caseStudy.stack": "Technology stack",
  "caseStudy.outcomes": "Outcomes",
  "seo.title": "Search title",
  "seo.description": "Search description",
};

const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);

/** The draft as the website would render it, with placeholders for anything not filled in yet. */
function previewOf(draft: Project, previewSrc: (src: string) => string): Project {
  const t = draft.theme;
  const image = (img: MediaImage | null): MediaImage | null => (img?.src ? { ...img, src: previewSrc(img.src) } : null);
  return {
    ...draft,
    media: {
      desktop: image(draft.media.desktop),
      mobile: image(draft.media.mobile),
      gallery: draft.media.gallery.map(image).filter((img): img is MediaImage => img !== null),
    },
    title: draft.title || draft.client || "Company name",
    category: draft.category || "Category",
    theme: {
      background: isHex(t.background) ? t.background : "#101110",
      foreground: isHex(t.foreground) ? t.foreground : "#F0F0E9",
      accent: isHex(t.accent) ? t.accent : "#B7FA74",
      pattern: t.pattern,
    },
    liveUrl: draft.liveUrl && /^https?:\/\//.test(draft.liveUrl) ? draft.liveUrl : draft.liveUrl ? `https://${draft.liveUrl}` : null,
  };
}

function StagePreview({ draft }: { draft: Project }) {
  const { previewSrc } = useEditor();
  return (
    <div className="overflow-hidden rounded-[var(--radius-panel)] border border-line bg-white">
      <div className="pointer-events-none [&_[data-stage]]:rounded-none">
        <ProjectStage project={previewOf(draft, previewSrc)} reveal={false} still aspect="aspect-[16/11]" />
      </div>
      <p className="px-4 py-3 text-[0.8125rem] text-mute">Live preview of the stage shown on the home page and in Our Work.</p>
    </div>
  );
}

function Aside({ draft, originalSlug, savedPublished, linkedEcosystem }: { draft: Project; originalSlug: string | null; savedPublished: boolean; linkedEcosystem: ProjectEditorProps["linkedEcosystem"] }) {
  const pending = draft.review.pending.length;
  return (
    <>
      <div className={cn(ui.card, "space-y-4 bg-white")}>
        <h2 className="label text-mute">Status</h2>
        <ul className="flex flex-wrap gap-2">
          <li className={cn(ui.chip, draft.published ? chipTone.live : chipTone.hidden)}>{draft.published ? "Shown on website" : "Hidden"}</li>
          {draft.featured ? <li className={cn(ui.chip, chipTone.home)}>On the home page</li> : null}
          {pending ? <li className={cn(ui.chip, chipTone.pending)}>{pending} to confirm</li> : null}
        </ul>
        {originalSlug && savedPublished ? (
          <p className="text-[0.875rem]">
            <a href={`/work/${originalSlug}`} target="_blank" rel="noopener noreferrer" className={ui.link}>
              View case study<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        ) : null}
        {linkedEcosystem.length ? (
          <p className="text-[0.875rem] text-mute">
            Ecosystem profile:{" "}
            {linkedEcosystem.map((e, i) => (
              <span key={e.slug}>
                {i ? ", " : null}
                <Link href={`/admin/ecosystem/${e.slug}`} className={cn(ui.link, "text-carbon")}>
                  {e.name}
                </Link>
              </span>
            ))}
          </p>
        ) : null}
      </div>
      <div className="hidden xl:block">
        <StagePreview draft={draft} />
      </div>
      <nav aria-label="Editor sections" className={cn(ui.card, "hidden bg-white xl:block")}>
        <h2 className="label text-mute">Sections</h2>
        <ul className="mt-3 space-y-1 text-[0.9375rem]">
          {sections.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="block rounded-md px-2 py-1.5 -mx-2 hover:bg-paper-2">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function CompanyFields({ isNew }: { isNew: boolean }) {
  const { draft, set } = useEditor();
  const [slugEdited, setSlugEdited] = useState(!isNew);
  const slug = (getIn(draft, "slug") as string) || "";
  const followName = (value: string) => {
    if (!slugEdited) set("slug", slugify(value));
  };
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <TextField
        path="client"
        label="Company name"
        required
        confirm="client"
        hint="The organisation Synapse worked with."
        onValueChange={(v) => {
          if (!getIn(draft, "title")) followName(v);
        }}
      />
      <TextField path="title" label="Project title" confirm="title" hint="Shown on the stage and case study. Usually the company name." onValueChange={followName} />
      <div className="md:col-span-2">
        <TextField
          path="slug"
          label="Page address"
          hint={
            <>
              The case study lives at <span className="font-mono text-carbon">/work/{slug || "…"}</span>.{" "}
              {isNew ? "Filled in from the title; edit it if you like." : "Changing it changes the page’s web address."}
            </>
          }
          inputClassName="font-mono"
          onValueChange={() => setSlugEdited(true)}
        />
      </div>
      <TextField path="industry" label="Industry" confirm="industry" hint="For example “Clean Technology & Electric Mobility”." />
      <TextField path="category" label="Category" required confirm="category" hint="The kind of work, for example “Web Development”." />
      <TextField path="liveUrl" label="Live website" type="url" confirm="liveUrl" hint="The company’s website, for example sharksolarsystems.com." />
      <TextField path="year" label="Year" confirm="year" hint="Leave blank until confirmed." />
      <div className="md:col-span-2">
        <TextField
          path="summary"
          label="Summary"
          required
          multiline
          rows={3}
          confirm="summary"
          hint="One or two sentences. Shown beside the stage on the home page and in Our Work."
        />
      </div>
    </div>
  );
}

function MediaFields() {
  const { draft, set } = useEditor();
  const gallery = (getIn(draft, "media.gallery") as Project["media"]["gallery"]) ?? [];
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <ConfirmToggle field="media" label="Screenshots" />
      </div>
      <ImageField
        path="media.desktop"
        label="Desktop screenshot"
        folder="work"
        hint="A full-page capture of the website at desktop width. It scrolls inside the browser frame."
        altHint="For example “Fairmont Shark home page on desktop”."
      />
      <ImageField path="media.mobile" label="Mobile screenshot" folder="work" shape="tall" hint="The website on a phone (portrait)." />
      {gallery.map((_, i) => (
        <ImageField
          key={i}
          path={`media.gallery.${i}`}
          label={`Extra screenshot ${i + 1}`}
          folder="work"
          shape="tall"
          hint={i === 0 ? "Shown as a second phone beside the mobile screenshot on the case study." : undefined}
          onRemove={() => set("media.gallery", gallery.filter((__, j) => j !== i))}
        />
      ))}
      {gallery.length < 6 ? (
        <button type="button" className={ui.buttonSmall} onClick={() => set("media.gallery", [...gallery, null])}>
          <span aria-hidden="true">+</span> Add an extra screenshot
        </button>
      ) : null}
      <p className="text-[0.8125rem] text-mute">
        Until screenshots are added, the stage shows a typographic cover in the company’s colours.
      </p>
    </div>
  );
}

export function ProjectEditor({ project, originalSlug, capabilities, linkedEcosystem, uploadLimit }: ProjectEditorProps) {
  const isNew = !originalSlug;
  return (
    <EditorForm
      action={saveProjectAction}
      initial={project as unknown as Record<string, unknown>}
      hidden={{ originalSlug: originalSlug ?? "" }}
      reviewFields={projectReviewFields}
      labels={labels}
      saveLabel={isNew ? "Create company" : "Save changes"}
      uploadLimit={uploadLimit}
      aside={(d) => <Aside draft={d as unknown as Project} originalSlug={originalSlug} savedPublished={project.published} linkedEcosystem={linkedEcosystem} />}
    >
      <EditorSection id="company" title="Company" description="Who the work was for and what it was.">
        <CompanyFields isNew={isNew} />
      </EditorSection>

      <EditorSection id="visibility" title="Where it appears" description="Hidden companies are saved but not shown anywhere on the website.">
        <div className="grid gap-3">
          <SwitchField path="published" label="Show on the website" description="Lists the company in Our Work and publishes its case study page." />
          <SwitchField path="featured" label="Show on the home page" description="Adds the company to “Ideas made real” on the home page (when shown on the website)." />
        </div>
        <CheckboxGroup
          path="filters"
          legend="Our Work filters"
          required
          hint="The filters this company appears under on the Our Work page."
          options={Object.entries(projectFilters).map(([value, label]) => ({ value, label }))}
        />
        <CheckboxGroup path="capabilities" legend="Capabilities" hint="Links the company from these services on the Solutions page." options={capabilities} />
      </EditorSection>

      <EditorSection id="design" title="Stage design" description="The colours and pattern of the company’s stage on the home page, in Our Work and on its case study.">
        <ThemeFields path="theme" confirm="theme" seed={(project.slug || "new") as string} />
        <div className="xl:hidden">
          <PreviewSlot />
        </div>
      </EditorSection>

      <EditorSection id="media" title="Screenshots" description="Real captures of the company’s website, shown inside the device frames.">
        <MediaFields />
      </EditorSection>

      <EditorSection
        id="case-study"
        title="Case study"
        description="The company’s case study page. Empty sections are left out, so only add what has been confirmed with the client."
      >
        <div className="grid gap-6 md:grid-cols-2">
          <TextField path="caseStudy.overview.company" label="About the company" multiline rows={4} confirm="caseStudy.overview.company" />
          <TextField path="caseStudy.overview.project" label="About the project" multiline rows={4} confirm="caseStudy.overview.project" />
        </div>
        <StringList path="caseStudy.objectives" label="Objectives" noun="objective" addLabel="Add an objective" confirm="caseStudy.objectives" hint="What the work had to achieve." />
        <StringList path="caseStudy.challenges" label="Challenges" noun="challenge" addLabel="Add a challenge" confirm="caseStudy.challenges" hint="What stood in the way." />
        <PairList path="caseStudy.contribution" label="Synapse’s contribution" noun="contribution" addLabel="Add a contribution" confirm="caseStudy.contribution" hint="What Synapse delivered, for example “Web development”." />
        <TextField path="caseStudy.approach.intro" label="Approach introduction" multiline rows={3} confirm="caseStudy.approach" />
        <PairList path="caseStudy.approach.steps" label="Approach steps" noun="step" addLabel="Add a step" hint="Shown as a numbered pathway, for example Understand, Structure, Design, Build." />
        <PairList path="caseStudy.features" label="Key features" noun="feature" addLabel="Add a feature" confirm="caseStudy.features" />
        <StringList path="caseStudy.stack" label="Technology stack" noun="technology" addLabel="Add a technology" multiline={false} confirm="caseStudy.stack" hint="Only list technologies that were actually used." />
        <PairList path="caseStudy.outcomes" label="Outcomes" noun="outcome" addLabel="Add an outcome" confirm="caseStudy.outcomes" hint="Only add results the client has confirmed. Never estimate figures." />
      </EditorSection>

      <EditorSection id="seo" title="Search engines" description="How the case study appears in search results and when shared. Leave blank to use the title and summary.">
        <TextField path="seo.title" label="Search title" hint="Defaults to “Project title — Case Study”." />
        <TextField path="seo.description" label="Search description" multiline rows={2} maxLength={200} hint="Defaults to the summary." />
      </EditorSection>

      <EditorSection id="review" title="Review" description="Fields marked “To confirm” are outlined on the website in review mode and listed by the content check, so nothing unverified goes unnoticed.">
        <ReviewFields fields={projectReviewFields} />
      </EditorSection>
    </EditorForm>
  );
}

function PreviewSlot() {
  const { draft } = useEditor();
  return <StagePreview draft={draft as unknown as Project} />;
}
