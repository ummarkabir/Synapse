"use client";

import { fieldId } from "@/lib/admin/fields";
import { cn } from "@/lib/cn";

import { ui } from "../styles";
import { getIn, useEditor } from "./context";
import { TextField } from "./fields";

/** Every "To confirm" flag in one place, plus notes for whoever verifies the content. */
export function ReviewFields({ fields }: { fields: Record<string, string> }) {
  const { draft, set } = useEditor();
  const pending = (getIn(draft, "review.pending") as string[] | undefined) ?? [];
  const id = fieldId("review.pending");
  const unknown = pending.filter((p) => !(p in fields));
  return (
    <>
      <fieldset id={id} tabIndex={-1} className="outline-none">
        <legend className={ui.label}>To confirm</legend>
        <p className={ui.hint}>
          {pending.length
            ? `${pending.length} ${pending.length === 1 ? "item is" : "items are"} waiting for confirmation.`
            : "Everything has been confirmed."}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {Object.entries(fields).map(([field, label]) => {
            const checked = pending.includes(field);
            return (
              <label
                key={field}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2.5 text-[0.9375rem] transition-colors",
                  checked ? "border-[#d48a2c] bg-[#fff3e2]" : "border-line bg-white hover:border-carbon/40",
                )}
              >
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-[#a35f00]"
                  checked={checked}
                  onChange={(e) => set("review.pending", e.target.checked ? [...pending, field] : pending.filter((p) => p !== field))}
                />
                {label}
              </label>
            );
          })}
        </div>
        {unknown.length ? (
          <p className={cn(ui.hint, "mt-3")}>Also flagged in the content file: {unknown.join(", ")}.</p>
        ) : null}
      </fieldset>
      <TextField path="review.notes" label="Notes for reviewers" multiline rows={3} hint="What has been verified, and what still needs checking." />
    </>
  );
}
