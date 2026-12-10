"use client";

import type { ReactNode } from "react";
import { flushSync } from "react-dom";

import { fieldId } from "@/lib/admin/fields";
import { cn } from "@/lib/cn";

import { ui } from "../styles";
import { getIn, useEditor } from "./context";
import { ConfirmToggle, describedBy, ErrorText } from "./fields";

function move<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

function focusLater(id: string) {
  document.getElementById(id)?.focus();
}

function RowActions({ index, count, noun, onMove, onRemove }: { index: number; count: number; noun: string; onMove: (to: number) => void; onRemove: () => void }) {
  const n = index + 1;
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" className={ui.iconButton} disabled={index === 0} onClick={() => onMove(index - 1)} aria-label={`Move ${noun} ${n} up`}>
        <svg viewBox="0 0 12 12" className="size-3.5" aria-hidden="true" focusable="false">
          <path d="M6 10V2M2.5 5.5 6 2l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      <button type="button" className={ui.iconButton} disabled={index === count - 1} onClick={() => onMove(index + 1)} aria-label={`Move ${noun} ${n} down`}>
        <svg viewBox="0 0 12 12" className="size-3.5" aria-hidden="true" focusable="false">
          <path d="M6 2v8M2.5 6.5 6 10l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      <button type="button" className={ui.buttonSmallDanger} onClick={onRemove} aria-label={`Remove ${noun} ${n}`}>
        Remove
      </button>
    </div>
  );
}

type ListShellProps = {
  path: string;
  label: string;
  hint?: ReactNode;
  confirm?: string;
  count: number;
  addLabel: string;
  onAdd: () => void;
  max?: number;
  children: ReactNode;
};

function ListShell({ path, label, hint, confirm, count, addLabel, onAdd, max = 24, children }: ListShellProps) {
  const { errors } = useEditor();
  const id = fieldId(path);
  const error = errors[path];
  return (
    <fieldset id={id} tabIndex={-1} className="min-w-0 outline-none" aria-labelledby={`${id}-legend`} aria-describedby={describedBy(id, { hint, error })}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5">
        <div>
          <p id={`${id}-legend`} className={ui.label}>
            {label}
          </p>
          {hint ? (
            <p id={`${id}-hint`} className={ui.hint}>
              {hint}
            </p>
          ) : null}
        </div>
        {confirm ? <ConfirmToggle field={confirm} label={label} /> : null}
      </div>
      {count ? <ol className="space-y-3">{children}</ol> : <p className="rounded-lg border border-dashed border-line-strong px-4 py-3 text-[0.875rem] text-mute">Nothing added yet.</p>}
      {error ? <ErrorText id={`${id}-error`}>{error}</ErrorText> : null}
      {count < max ? (
        <button type="button" onClick={onAdd} className={cn(ui.buttonSmall, "mt-3")}>
          <span aria-hidden="true">+</span> {addLabel}
        </button>
      ) : null}
    </fieldset>
  );
}

/** An ordered list of short texts (objectives, challenges, technologies…). */
export function StringList({
  path,
  label,
  hint,
  confirm,
  noun,
  addLabel,
  multiline = true,
  placeholder,
}: {
  path: string;
  label: string;
  hint?: ReactNode;
  confirm?: string;
  noun: string;
  addLabel: string;
  multiline?: boolean;
  placeholder?: string;
}) {
  const { draft, set, errors } = useEditor();
  const items = (getIn(draft, path) as string[] | undefined) ?? [];
  const add = () => {
    flushSync(() => set(path, [...items, ""]));
    focusLater(fieldId(`${path}.${items.length}`));
  };
  return (
    <ListShell path={path} label={label} hint={hint} confirm={confirm} count={items.length} addLabel={addLabel} onAdd={add}>
      {items.map((item, i) => {
        const id = fieldId(`${path}.${i}`);
        const error = errors[`${path}.${i}`];
        const props = {
          id,
          value: item,
          placeholder,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": error ? `${id}-error` : undefined,
          onChange: (e: { target: { value: string } }) => set(path, items.map((v, j) => (j === i ? e.target.value : v))),
          className: ui.input,
        };
        return (
          <li key={i} className="rounded-lg border border-line bg-white/60 p-3">
            <div className="mb-2 flex items-center justify-between gap-3">
              <label htmlFor={id} className="text-[0.8125rem] font-medium text-mute">
                {noun.charAt(0).toUpperCase() + noun.slice(1)} {i + 1}
              </label>
              <RowActions
                index={i}
                count={items.length}
                noun={noun}
                onMove={(to) => {
                  flushSync(() => set(path, move(items, i, to)));
                  focusLater(fieldId(`${path}.${to}`));
                }}
                onRemove={() => {
                  flushSync(() => set(path, items.filter((_, j) => j !== i)));
                  focusLater(items.length > 1 ? fieldId(`${path}.${Math.max(0, i - 1)}`) : fieldId(path));
                }}
              />
            </div>
            {multiline ? <textarea {...props} rows={2} className={cn(ui.input, "resize-y leading-relaxed")} /> : <input {...props} type="text" autoComplete="off" />}
            {error ? <ErrorText id={`${id}-error`}>{error}</ErrorText> : null}
          </li>
        );
      })}
    </ListShell>
  );
}

type Pair = { title: string; body: string };

/** An ordered list of title + description pairs (features, steps, outcomes…). */
export function PairList({
  path,
  label,
  hint,
  confirm,
  noun,
  addLabel,
  titleLabel = "Title",
  bodyLabel = "Description",
}: {
  path: string;
  label: string;
  hint?: ReactNode;
  confirm?: string;
  noun: string;
  addLabel: string;
  titleLabel?: string;
  bodyLabel?: string;
}) {
  const { draft, set, errors } = useEditor();
  const items = (getIn(draft, path) as Pair[] | undefined) ?? [];
  const update = (i: number, key: keyof Pair, value: string) => set(path, items.map((p, j) => (j === i ? { ...p, [key]: value } : p)));
  const add = () => {
    flushSync(() => set(path, [...items, { title: "", body: "" }]));
    focusLater(fieldId(`${path}.${items.length}.title`));
  };
  return (
    <ListShell path={path} label={label} hint={hint} confirm={confirm} count={items.length} addLabel={addLabel} onAdd={add}>
      {items.map((item, i) => {
        const titleId = fieldId(`${path}.${i}.title`);
        const bodyId = fieldId(`${path}.${i}.body`);
        const titleError = errors[`${path}.${i}.title`];
        const bodyError = errors[`${path}.${i}.body`];
        return (
          <li key={i} className="rounded-lg border border-line bg-white/60 p-3">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-[0.8125rem] font-medium" aria-hidden="true">
                {noun.charAt(0).toUpperCase() + noun.slice(1)} {i + 1}
              </p>
              <RowActions
                index={i}
                count={items.length}
                noun={noun}
                onMove={(to) => {
                  flushSync(() => set(path, move(items, i, to)));
                  focusLater(fieldId(`${path}.${to}.title`));
                }}
                onRemove={() => {
                  flushSync(() => set(path, items.filter((_, j) => j !== i)));
                  focusLater(items.length > 1 ? fieldId(`${path}.${Math.max(0, i - 1)}.title`) : fieldId(path));
                }}
              />
            </div>
            <div className="grid gap-3">
              <div>
                <label htmlFor={titleId} className="mb-1 block text-[0.75rem] font-medium text-mute">
                  <span className="sr-only">{`${noun.charAt(0).toUpperCase() + noun.slice(1)} ${i + 1}: `}</span>
                  {titleLabel}
                </label>
                <input
                  id={titleId}
                  type="text"
                  autoComplete="off"
                  value={item.title}
                  aria-invalid={titleError ? true : undefined}
                  aria-describedby={titleError ? `${titleId}-error` : undefined}
                  onChange={(e) => update(i, "title", e.target.value)}
                  className={cn(ui.input, "font-medium")}
                />
                {titleError ? <ErrorText id={`${titleId}-error`}>{titleError}</ErrorText> : null}
              </div>
              <div>
                <label htmlFor={bodyId} className="mb-1 block text-[0.75rem] font-medium text-mute">
                  <span className="sr-only">{`${noun.charAt(0).toUpperCase() + noun.slice(1)} ${i + 1}: `}</span>
                  {bodyLabel}
                </label>
                <textarea
                  id={bodyId}
                  rows={2}
                  value={item.body}
                  aria-invalid={bodyError ? true : undefined}
                  aria-describedby={bodyError ? `${bodyId}-error` : undefined}
                  onChange={(e) => update(i, "body", e.target.value)}
                  className={cn(ui.input, "resize-y leading-relaxed")}
                />
                {bodyError ? <ErrorText id={`${bodyId}-error`}>{bodyError}</ErrorText> : null}
              </div>
            </div>
          </li>
        );
      })}
    </ListShell>
  );
}
