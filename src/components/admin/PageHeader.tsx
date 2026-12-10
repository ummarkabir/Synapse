import type { ReactNode } from "react";

import { ui } from "./styles";

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {eyebrow ? <div className="mb-3 text-[0.875rem] text-mute">{eyebrow}</div> : null}
        <h1 className={ui.h1}>{title}</h1>
        {description ? <p className="mt-2 max-w-[62ch] text-[0.9375rem] text-mute">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </header>
  );
}
