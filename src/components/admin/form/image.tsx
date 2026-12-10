"use client";

import { useId, useState, type ReactNode } from "react";

import { fieldId } from "@/lib/admin/fields";
import type { MediaImage } from "@/lib/content/schema";
import { cn } from "@/lib/cn";

import { ui } from "../styles";
import { getIn, useEditor } from "./context";
import { ConfirmToggle, ErrorText } from "./fields";

type UploadResult = { src: string; width: number; height: number; token?: string } | { error: string };

async function upload(file: File, folder: "work" | "ecosystem"): Promise<UploadResult> {
  const body = new FormData();
  body.append("file", file);
  body.append("folder", folder);
  try {
    const res = await fetch("/admin/upload", { method: "POST", body, credentials: "same-origin" });
    const data = (await res.json().catch(() => ({}))) as Partial<{ src: string; width: number; height: number; token: string; error: string }>;
    if (!res.ok || !data.src) {
      if (res.status === 413) return { error: "That image is too large for the server. Use a smaller file." };
      return { error: data.error ?? "The upload failed. Please try again." };
    }
    return { src: data.src, width: data.width!, height: data.height!, token: data.token };
  } catch {
    return { error: "The upload failed. Check your connection and try again." };
  }
}

type ImageFieldProps = {
  path: string;
  label: string;
  hint?: ReactNode;
  folder: "work" | "ecosystem";
  confirm?: string;
  altHint?: string;
  /** Preview shape: tall screenshots are cropped from the top. */
  shape?: "wide" | "tall" | "square";
  onRemove?: () => void;
};

/**
 * Upload an image (JPEG, PNG or WebP). The file is sent straight away; the content entry
 * (and, when saving to GitHub, the repository) only changes when the form is saved.
 */
export function ImageField({ path, label, hint, folder, confirm, altHint, shape = "wide", onRemove }: ImageFieldProps) {
  const { draft, set, errors, uploadLimit, addUpload, previewSrc } = useEditor();
  const limitMb = Math.round(uploadLimit / 1024 / 1024);
  const image = getIn(draft, path) as MediaImage | null | undefined;
  const id = fieldId(path);
  const altId = fieldId(`${path}.alt`);
  const statusId = useId();
  const [status, setStatus] = useState<{ busy: boolean; error?: string; done?: string }>({ busy: false });
  const error = errors[path] ?? errors[`${path}.src`];
  const altError = errors[`${path}.alt`];

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > uploadLimit) {
      setStatus({ busy: false, error: `Images must be ${limitMb} MB or smaller. This one is ${(file.size / 1024 / 1024).toFixed(1)} MB.` });
      return;
    }
    setStatus({ busy: true });
    const result = await upload(file, folder);
    if ("error" in result) {
      setStatus({ busy: false, error: result.error });
      return;
    }
    addUpload(result.src, { preview: URL.createObjectURL(file), token: result.token });
    set(path, { src: result.src, width: result.width, height: result.height, alt: image?.alt ?? "" });
    setStatus({ busy: false, done: `Uploaded (${result.width} × ${result.height} pixels). Save to publish it.` });
  };

  return (
    <div id={id} tabIndex={-1} className="min-w-0 rounded-lg border border-line bg-white/60 p-4 outline-none" role="group" aria-labelledby={`${id}-label`}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5">
        <div>
          <p id={`${id}-label`} className={ui.label}>
            {label}
          </p>
          {hint ? <p className={ui.hint}>{hint}</p> : null}
        </div>
        {confirm ? <ConfirmToggle field={confirm} label={label} /> : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,11rem)_1fr]">
        <div
          className={cn(
            "relative overflow-hidden rounded-md border border-line bg-paper-2",
            shape === "tall" ? "aspect-[9/16]" : shape === "square" ? "aspect-square" : "aspect-[16/10]",
          )}
        >
          {image?.src ? (
            // Admin preview of a just-uploaded file: next/image would need a rebuild to optimise it.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewSrc(image.src)} alt="" className={cn("size-full", shape === "square" ? "object-contain p-2" : "object-cover object-top")} />
          ) : (
            <span className="absolute inset-0 grid place-items-center px-3 text-center text-[0.75rem] text-mute">No image yet</span>
          )}
        </div>

        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className={cn(ui.buttonSmall, "relative cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-carbon", status.busy && "pointer-events-none opacity-60")}>
              {status.busy ? "Uploading…" : image?.src ? "Replace image" : "Upload image"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={status.busy}
                aria-describedby={statusId}
                onChange={(e) => {
                  void onFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {image?.src ? (
              <button
                type="button"
                className={ui.buttonSmallDanger}
                onClick={() => {
                  if (onRemove) onRemove();
                  else set(path, null);
                  setStatus({ busy: false, done: "Image removed. Save to apply." });
                }}
              >
                Remove<span className="sr-only"> {label.toLowerCase()}</span>
              </button>
            ) : null}
          </div>
          <p id={statusId} role="status" className="text-[0.8125rem] text-mute">
            {status.busy ? "Uploading…" : status.done ?? `JPEG, PNG or WebP, up to ${limitMb} MB.`}
          </p>
          {status.error ? <ErrorText>{status.error}</ErrorText> : null}
          {error ? <ErrorText id={`${id}-error`}>{error}</ErrorText> : null}

          {image?.src ? (
            <div>
              <label htmlFor={altId} className={ui.label}>
                Image description
              </label>
              <p id={`${altId}-hint`} className={ui.hint}>
                {altHint ?? "What the image shows, for people using screen readers."}
              </p>
              <input
                id={altId}
                type="text"
                value={image.alt === "-" ? "" : image.alt}
                aria-invalid={altError ? true : undefined}
                aria-describedby={[`${altId}-hint`, altError ? `${altId}-error` : null].filter(Boolean).join(" ")}
                onChange={(e) => set(`${path}.alt`, e.target.value)}
                className={cn(ui.input, "mt-1.5")}
              />
              {altError ? <ErrorText id={`${altId}-error`}>{altError}</ErrorText> : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
