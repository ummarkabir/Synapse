"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";

import { ui } from "./styles";

/** Two-step delete: the destructive button only appears after an explicit first step. */
export function DeleteZone({
  action,
  slug,
  name,
  description,
}: {
  action: (formData: FormData) => Promise<void>;
  slug: string;
  name: string;
  description: string;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <section aria-labelledby="delete-title" className={cn(ui.card, "mt-10 border-[#e6b4ae] bg-[#fffaf9]")}>
      <h2 id="delete-title" className={ui.h2}>
        Delete {name}
      </h2>
      <p className="mt-1.5 max-w-[62ch] text-mute">{description}</p>
      {confirming ? (
        <form action={action} className="mt-5 flex flex-wrap items-center gap-3">
          <input type="hidden" name="slug" value={slug} />
          <p role="alert" className="w-full font-medium text-[#8f1d17]">
            This can’t be undone. Delete {name} permanently?
          </p>
          <button type="submit" className={ui.buttonDanger}>
            Yes, delete permanently
          </button>
          <button type="button" className={ui.buttonSecondary} onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </form>
      ) : (
        <button type="button" className={cn(ui.buttonSecondaryDanger, "mt-5")} onClick={() => setConfirming(true)}>
          Delete {name}…
        </button>
      )}
    </section>
  );
}
