"use client";

import { useActionState, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { fieldId, type FieldErrors, type SaveState } from "@/lib/admin/fields";
import { cn } from "@/lib/cn";

import { ui } from "../styles";
import { EditorContext, setIn, type EditorUpload } from "./context";

type EditorFormProps<T extends Record<string, unknown>> = {
  action: (state: SaveState, formData: FormData) => Promise<SaveState>;
  initial: T;
  /** Extra hidden inputs sent with the payload (e.g. the original slug). */
  hidden?: Record<string, string>;
  reviewFields: Record<string, string>;
  /** Human labels for error messages, keyed by field path. */
  labels: Record<string, string>;
  saveLabel: string;
  /** Optional live view of the draft (preview, status…), rendered beside the form. */
  aside?: (draft: T) => ReactNode;
  /** Largest image the server accepts, in bytes. */
  uploadLimit?: number;
  children: ReactNode;
};

const idle: SaveState = { status: "idle" };

function describe(path: string, labels: Record<string, string>) {
  const parts = path.split(".");
  for (let i = parts.length; i > 0; i--) {
    const base = parts.slice(0, i).join(".");
    if (labels[base]) {
      const index = parts[i];
      return index && /^\d+$/.test(index) ? `${labels[base]}, item ${Number(index) + 1}` : labels[base];
    }
  }
  return "Form";
}

/** Focuses the field for an error path, falling back to its nearest parent on the page. */
function focusField(path: string) {
  const parts = path.split(".");
  for (let i = parts.length; i > 0; i--) {
    const el = document.getElementById(fieldId(parts.slice(0, i).join(".")));
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.focus({ preventScroll: true });
      return;
    }
  }
}

/**
 * Shared editor frame: keeps the draft, submits it as one JSON payload to a Server Action,
 * shows an error summary that links to each problem, and warns before leaving with
 * unsaved changes.
 */
export function EditorForm<T extends Record<string, unknown>>({
  action,
  initial,
  hidden,
  reviewFields,
  labels,
  saveLabel,
  aside,
  uploadLimit = 10 * 1024 * 1024,
  children,
}: EditorFormProps<T>) {
  const [draft, setDraft] = useState<T>(initial);
  const [uploads, setUploads] = useState<Record<string, EditorUpload>>({});
  const [state, formAction, pending] = useActionState(action, idle);
  // Errors clear field by field as they are edited, until the next save attempt.
  const [edited, setEdited] = useState<{ for: SaveState; paths: string[] }>({ for: idle, paths: [] });
  const summaryRef = useRef<HTMLDivElement>(null);
  const submitting = useRef(false);

  const set = useCallback(
    (path: string, value: unknown) => {
      setDraft((d) => setIn(d, path, value));
      setEdited((e) => ({ for: state, paths: e.for === state ? [...e.paths, path] : [path] }));
    },
    [state],
  );

  const errors: FieldErrors = useMemo(() => {
    if (state.status !== "error") return {};
    const cleared = edited.for === state ? edited.paths : [];
    return Object.fromEntries(Object.entries(state.errors).filter(([p]) => !cleared.some((c) => p === c || p.startsWith(`${c}.`))));
  }, [state, edited]);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(initial), [draft, initial]);

  // Local previews are released when the editor goes away.
  const [previewUrls] = useState(() => new Set<string>());
  useEffect(() => () => previewUrls.forEach((url) => URL.revokeObjectURL(url)), [previewUrls]);
  const addUpload = useCallback(
    (src: string, upload: EditorUpload) => {
      previewUrls.add(upload.preview);
      setUploads((u) => ({ ...u, [src]: upload }));
    },
    [previewUrls],
  );
  const previewSrc = useCallback((src: string) => uploads[src]?.preview ?? src, [uploads]);
  // Tokens for uploads the draft still uses; the server adds those images to the same commit.
  const uploadTokens = useMemo(() => {
    const text = JSON.stringify(draft);
    return Object.entries(uploads)
      .filter(([src, u]) => u.token && text.includes(JSON.stringify(src)))
      .map(([, u]) => u.token);
  }, [draft, uploads]);


  useEffect(() => {
    if (state.status === "error") summaryRef.current?.focus();
    submitting.current = false;
  }, [state]);

  // Warn before leaving with unsaved changes: browser navigation and in-app links.
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (submitting.current) return;
      e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.origin !== window.location.origin || link.hash && link.pathname === window.location.pathname) return;
      if (!window.confirm("You have unsaved changes. Leave this page without saving them?")) e.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  // List problems in the order the fields appear on the page (labels are declared in that order).
  const order = Object.keys(labels);
  const rank = (path: string) => {
    const parts = path.split(".");
    for (let i = parts.length; i > 0; i--) {
      const index = order.indexOf(parts.slice(0, i).join("."));
      if (index >= 0) return index;
    }
    return order.length;
  };
  const errorEntries =
    state.status === "error" ? Object.entries(state.errors).filter(([p]) => p !== "form").sort(([a], [b]) => rank(a) - rank(b)) : [];

  return (
    <EditorContext.Provider value={{ draft, set, errors, reviewFields, uploadLimit, addUpload, previewSrc }}>
      <form
        action={formAction}
        noValidate
        onSubmit={() => {
          submitting.current = true;
        }}
        className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start"
      >
        <input type="hidden" name="payload" value={JSON.stringify(draft)} />
        <input type="hidden" name="uploads" value={JSON.stringify(uploadTokens)} />
        {Object.entries(hidden ?? {}).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}

        <div className="min-w-0 space-y-6">
          {state.status === "error" ? (
            <div
              ref={summaryRef}
              tabIndex={-1}
              role="alert"
              aria-labelledby="error-summary-title"
              className="rounded-[var(--radius-panel)] border-2 border-[#b3261e] bg-[#fff6f5] p-5 outline-none sm:p-6"
            >
              <h2 id="error-summary-title" className="text-[1.0625rem] font-semibold text-[#8f1d17]">
                Not saved yet
              </h2>
              <p className="mt-1 text-[0.9375rem]">{state.message}</p>
              {errorEntries.length ? (
                <ul className="mt-3 space-y-1.5 text-[0.9375rem]">
                  {errorEntries.map(([path, message]) => (
                    <li key={path}>
                      <a
                        href={`#${fieldId(path)}`}
                        className="font-medium text-[#8f1d17] underline underline-offset-2"
                        onClick={(e) => {
                          e.preventDefault();
                          focusField(path);
                        }}
                      >
                        {describe(path, labels)}: {message}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          {children}

          {/* Below the widest layout the save button travels with the form. */}
          <div className="sticky bottom-0 z-20 -mx-5 flex items-center justify-between gap-4 border-t border-line bg-offwhite/95 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8 xl:hidden">
            <p className="text-[0.8125rem] text-mute">{pending ? "Saving…" : dirty ? "Unsaved changes" : "No unsaved changes"}</p>
            <button type="submit" className={ui.button} disabled={pending}>
              {pending ? "Saving…" : saveLabel}
            </button>
          </div>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-6" aria-label="Save and preview">
          <div className={cn(ui.card, "hidden space-y-4 bg-white xl:block")}>
            <button type="submit" className={cn(ui.button, "w-full")} disabled={pending}>
              {pending ? "Saving…" : saveLabel}
            </button>
            <p className="text-center text-[0.8125rem] text-mute" role="status">
              {pending ? "Saving your changes…" : dirty ? "You have unsaved changes." : "No unsaved changes."}
            </p>
          </div>
          {aside ? aside(draft) : null}
        </aside>
      </form>
    </EditorContext.Provider>
  );
}

export function EditorSection({ id, title, description, children }: { id: string; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn(ui.card, "scroll-mt-6")}>
      <h2 id={`${id}-title`} className={ui.h2}>
        {title}
      </h2>
      {description ? <p className="mt-1.5 max-w-[60ch] text-[0.9375rem] text-mute">{description}</p> : null}
      <div className="mt-6 space-y-6">{children}</div>
    </section>
  );
}
