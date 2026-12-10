/** Shared class names for the admin area (light surface, carbon actions). */

export const ui = {
  input:
    "block w-full rounded-lg border border-line-strong bg-white px-3.5 py-2.5 text-[0.9375rem] text-carbon placeholder:text-mute/80 transition-colors hover:border-carbon/50 aria-[invalid=true]:border-[#b3261e] aria-[invalid=true]:bg-[#fff6f5]",
  label: "block text-[0.875rem] font-medium leading-snug",
  hint: "mt-1 text-[0.8125rem] leading-snug text-mute",
  error: "mt-1.5 flex items-start gap-1.5 text-[0.8125rem] font-medium text-[#b3261e]",
  card: "rounded-[var(--radius-panel)] border border-line bg-white/70 p-5 sm:p-7",
  h1: "heading text-[clamp(1.875rem,3vw,2.5rem)] leading-[1.05]",
  h2: "heading text-[1.375rem] leading-tight",
  button:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-carbon px-5 text-[0.9375rem] font-medium text-offwhite transition-colors hover:bg-carbon/85 disabled:cursor-not-allowed disabled:opacity-60",
  buttonSecondary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line-strong bg-white/60 px-5 text-[0.9375rem] font-medium text-carbon transition-colors hover:border-carbon disabled:cursor-not-allowed disabled:opacity-60",
  buttonSmall:
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-line-strong bg-white/60 px-3.5 text-[0.8125rem] font-medium text-carbon transition-colors hover:border-carbon disabled:cursor-not-allowed disabled:opacity-40",
  buttonSmallDanger:
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-line-strong bg-white/60 px-3.5 text-[0.8125rem] font-medium text-carbon transition-colors hover:border-[#b3261e] hover:text-[#b3261e]",
  buttonSecondaryDanger:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line-strong bg-white/60 px-5 text-[0.9375rem] font-medium text-[#8f1d17] transition-colors hover:border-[#b3261e]",
  buttonSmallPrimary:
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-carbon px-3.5 text-[0.8125rem] font-medium text-offwhite transition-colors hover:bg-carbon/85",
  iconButton:
    "inline-flex size-9 items-center justify-center rounded-full border border-line-strong bg-white/60 text-carbon transition-colors hover:border-carbon disabled:cursor-not-allowed disabled:opacity-35",
  buttonDanger:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#b3261e] px-5 text-[0.9375rem] font-medium text-white transition-colors hover:bg-[#8f1d17]",
  link: "font-medium underline decoration-line-strong underline-offset-[0.2em] transition-colors hover:decoration-carbon",
  chip: "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] font-medium leading-none",
} as const;

export const chipTone = {
  live: "bg-[#dff3cf] text-[#1f4d0a]",
  hidden: "bg-paper-2 text-mute",
  home: "bg-carbon text-offwhite",
  pending: "bg-[#ffe3bf] text-[#6b3a00]",
} as const;
