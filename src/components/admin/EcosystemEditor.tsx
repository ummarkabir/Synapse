"use client";

import { useState } from "react";

import { saveEcosystemAction } from "@/lib/admin/actions";
import { ecosystemReviewFields, slugify } from "@/lib/admin/fields";
import { relationshipTypes, type EcosystemEntry } from "@/lib/content/schema";
import { cn } from "@/lib/cn";

import { SignatureArt } from "@/components/visuals/SignatureArt";

import { getIn, useEditor } from "./form/context";
import { EditorForm, EditorSection } from "./form/editor";
import { SelectField, SwitchField, TextField } from "./form/fields";
import { ImageField } from "./form/image";
import { PairList } from "./form/lists";
import { ReviewFields } from "./form/review";
import { ThemeFields } from "./form/theme";
import { chipTone, ui } from "./styles";

type Option = { value: string; label: string };

const labels: Record<string, string> = {
  form: "Form",
  name: "Name",
  slug: "Page address",
  category: "Category",
  url: "Website",
  summary: "Summary",
  overview: "Overview",
  purpose: "Purpose",
  features: "Features",
  "relationship.type": "Relationship",
  "relationship.statement": "Relationship statement",
  relatedProject: "Related company",
  logo: "Logo",
  "identity.background": "Background colour",
  "identity.foreground": "Text colour",
  "identity.accent": "Accent colour",
  "identity.pattern": "Pattern",
  "seo.title": "Search title",
  "seo.description": "Search description",
};

const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);

function IdentityPreview({ draft }: { draft: EcosystemEntry }) {
  const t = draft.identity;
  const bg = isHex(t.background) ? t.background : "#101110";
  const fg = isHex(t.foreground) ? t.foreground : "#F0F0E9";
  const accent = isHex(t.accent) ? t.accent : "#B7FA74";
  return (
    <div className="overflow-hidden rounded-[var(--radius-panel)] border border-line bg-white">
      <div className="relative aspect-[16/11] p-5" style={{ background: bg, color: fg }} data-art-play="on">
        <SignatureArt pattern={t.pattern} seed={draft.slug || "preview"} foreground={fg} accent={accent} />
        <div className="relative flex h-full flex-col justify-between">
          <span className="label" style={{ color: accent }}>
            {draft.category || "Category"}
          </span>
          <span className="display text-[2rem] leading-[0.95]">{draft.name || "Name"}</span>
        </div>
      </div>
      <p className="px-4 py-3 text-[0.8125rem] text-mute">Live preview of the profile’s colours.</p>
    </div>
  );
}

function NameFields({ isNew }: { isNew: boolean }) {
  const { draft, set } = useEditor();
  const [slugEdited, setSlugEdited] = useState(!isNew);
  const slug = (getIn(draft, "slug") as string) || "";
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <TextField path="name" label="Name" required confirm="name" onValueChange={(v) => !slugEdited && set("slug", slugify(v))} />
      <TextField path="category" label="Category" confirm="category" hint="For example “Digital Platform”." />
      <TextField
        path="slug"
        label="Page address"
        inputClassName="font-mono"
        onValueChange={() => setSlugEdited(true)}
        hint={
          <>
            The profile lives at <span className="font-mono text-carbon">/ecosystem/{slug || "…"}</span>.
          </>
        }
      />
      <TextField path="url" label="Website" type="url" confirm="url" hint="For example uvalid.ng." />
      <div className="md:col-span-2">
        <TextField path="summary" label="Summary" required multiline rows={2} confirm="summary" hint="One sentence, shown on the home page and in the ecosystem list." />
      </div>
    </div>
  );
}

export function EcosystemEditor({
  entry,
  originalSlug,
  projects,
  uploadLimit,
}: {
  entry: EcosystemEntry;
  originalSlug: string | null;
  projects: Option[];
  /** Largest image the server accepts, in bytes. */
  uploadLimit: number;
}) {
  const isNew = !originalSlug;
  return (
    <EditorForm
      action={saveEcosystemAction}
      initial={entry as unknown as Record<string, unknown>}
      hidden={{ originalSlug: originalSlug ?? "" }}
      reviewFields={ecosystemReviewFields}
      labels={labels}
      saveLabel={isNew ? "Create profile" : "Save changes"}
      uploadLimit={uploadLimit}
      aside={(d) => {
        const draft = d as unknown as EcosystemEntry;
        return (
          <>
            <div className={cn(ui.card, "space-y-3 bg-white")}>
              <h2 className="label text-mute">Status</h2>
              <ul className="flex flex-wrap gap-2">
                <li className={cn(ui.chip, draft.published ? chipTone.live : chipTone.hidden)}>{draft.published ? "Shown on website" : "Hidden"}</li>
                {draft.review.pending.length ? <li className={cn(ui.chip, chipTone.pending)}>{draft.review.pending.length} to confirm</li> : null}
              </ul>
              {originalSlug && entry.published ? (
                <p className="text-[0.875rem]">
                  <a href={`/ecosystem/${originalSlug}`} target="_blank" rel="noopener noreferrer" className={ui.link}>
                    View profile<span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </p>
              ) : null}
            </div>
            <IdentityPreview draft={draft} />
          </>
        );
      }}
    >
      <EditorSection id="profile" title="Profile" description="An organisation, product or venture in the Synapse ecosystem.">
        <NameFields isNew={isNew} />
        <SwitchField path="published" label="Show on the website" description="Lists the profile on the home page and publishes its page." />
      </EditorSection>

      <EditorSection
        id="relationship"
        title="Relationship"
        description="How the organisation relates to Synapse. Never imply ownership or affiliation that hasn’t been confirmed: “Ecosystem member” is the safe choice."
      >
        <SelectField
          path="relationship.type"
          label="Relationship"
          confirm="relationship.type"
          options={Object.entries(relationshipTypes).map(([value, r]) => ({ value, label: r.label, description: r.description }))}
        />
        <TextField path="relationship.statement" label="Relationship statement" required confirm="relationship.statement" hint="One short sentence, for example “Platform developed by Synapse.”" />
        <SelectField path="relatedProject" label="Related company" emptyLabel="None" options={projects} hint="Links the profile to the company’s case study in Our Work." />
      </EditorSection>

      <EditorSection id="story" title="About">
        <TextField path="overview" label="Overview" multiline rows={4} confirm="overview" />
        <TextField path="purpose" label="Purpose" multiline rows={3} confirm="purpose" hint="Who it serves and the problem it solves." />
        <PairList path="features" label="Features" noun="feature" addLabel="Add a feature" confirm="features" />
      </EditorSection>

      <EditorSection id="identity" title="Identity" description="Logo, colours and pattern for the profile.">
        <ImageField path="logo" label="Logo" folder="ecosystem" shape="square" confirm="logo" hint="PNG or WebP with a transparent background works best." altHint="Usually the organisation’s name, for example “UValid logo”." />
        <ThemeFields path="identity" confirm="identity" seed={entry.slug || "new"} />
      </EditorSection>

      <EditorSection id="seo" title="Search engines" description="Leave blank to use the name and summary.">
        <TextField path="seo.title" label="Search title" hint="Defaults to “Name — Synapse Ecosystem”." />
        <TextField path="seo.description" label="Search description" multiline rows={2} maxLength={200} hint="Defaults to the summary." />
      </EditorSection>

      <EditorSection id="review" title="Review">
        <ReviewFields fields={ecosystemReviewFields} />
      </EditorSection>
    </EditorForm>
  );
}
