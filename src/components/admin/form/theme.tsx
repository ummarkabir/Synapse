"use client";

import { artPatterns } from "@/lib/content/schema";
import { fieldId } from "@/lib/admin/fields";
import { contrastRatio } from "@/lib/color";
import { cn } from "@/lib/cn";

import { SignatureArt } from "@/components/visuals/SignatureArt";

import { ui } from "../styles";
import { getIn, useEditor } from "./context";
import { ColourField, ConfirmToggle, ErrorText } from "./fields";

const patternLabels: Record<(typeof artPatterns)[number], string> = {
  flow: "Flow",
  rings: "Rings",
  grid: "Grid",
  radial: "Radial",
};

const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);

/** Colours and generative pattern for a company's stage (or an ecosystem identity). */
export function ThemeFields({ path, confirm, seed }: { path: "theme" | "identity"; confirm?: string; seed: string }) {
  const { draft, set, errors } = useEditor();
  const theme = (getIn(draft, path) ?? {}) as { background?: string; foreground?: string; accent?: string; pattern?: string };
  const ratio = isHex(theme.background) && isHex(theme.foreground) ? contrastRatio(theme.background, theme.foreground) : null;
  const patternId = fieldId(`${path}.pattern`);
  const patternError = errors[`${path}.pattern`];
  const coloursId = fieldId(`${path}.colours`);
  const coloursLabel = path === "theme" ? "Stage colours" : "Colours";

  return (
    <div className="space-y-6">
      <div role="group" aria-labelledby={coloursId} aria-describedby={`${coloursId}-hint`}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p id={coloursId} className={ui.label}>
              {coloursLabel}
            </p>
            <p id={`${coloursId}-hint`} className={ui.hint}>
              {path === "theme"
                ? "Used for the stage on the home page, in Our Work and on the case study."
                : "Used for the profile’s page and its card on the home page."}
            </p>
          </div>
          {confirm ? <ConfirmToggle field={confirm} label={coloursLabel} /> : null}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <ColourField path={`${path}.background`} label="Background" />
          <ColourField path={`${path}.foreground`} label="Text" />
          <ColourField path={`${path}.accent`} label="Accent" />
        </div>
      </div>
      {ratio !== null ? (
        <p
          className={cn(
            "rounded-lg px-3.5 py-2.5 text-[0.875rem]",
            ratio >= 4.5 ? "bg-[#e7f4dc] text-[#1f4d0a]" : "bg-[#fff1df] text-[#6b3a00]",
          )}
        >
          Text contrast {ratio.toFixed(1)}:1 —{" "}
          {ratio >= 4.5 ? "readable for all text sizes." : "too low for small text. Choose colours further apart (aim for 4.5:1 or more)."}
        </p>
      ) : null}

      <fieldset id={patternId} tabIndex={-1} className="outline-none" aria-describedby={patternError ? `${patternId}-error` : undefined}>
        <legend className={ui.label}>Pattern</legend>
        <p className={ui.hint}>Generative line work drawn behind the device frames.</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {artPatterns.map((p) => {
            const checked = theme.pattern === p;
            return (
              <label
                key={p}
                className={cn(
                  "group cursor-pointer overflow-hidden rounded-lg border-2 bg-white transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-carbon",
                  checked ? "border-carbon" : "border-transparent hover:border-carbon/30",
                )}
              >
                <input type="radio" name={`${path}-pattern`} value={p} checked={checked} onChange={() => set(`${path}.pattern`, p)} className="sr-only" />
                <span className="relative block aspect-[4/3]" style={{ background: isHex(theme.background) ? theme.background : "#101110" }} data-art-play="on">
                  <SignatureArt
                    pattern={p}
                    seed={seed || "preview"}
                    foreground={isHex(theme.foreground) ? theme.foreground : "#F0F0E9"}
                    accent={isHex(theme.accent) ? theme.accent : "#B7FA74"}
                    density={0.35}
                  />
                </span>
                <span className="flex items-center justify-between px-3 py-2 text-[0.875rem] font-medium">
                  {patternLabels[p]}
                  {checked ? (
                    <svg viewBox="0 0 12 12" className="size-3.5" aria-hidden="true" focusable="false">
                      <path d="M2 6.5 5 9l5-6" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    </svg>
                  ) : null}
                </span>
              </label>
            );
          })}
        </div>
        {patternError ? <ErrorText id={`${patternId}-error`}>{patternError}</ErrorText> : null}
      </fieldset>
    </div>
  );
}
