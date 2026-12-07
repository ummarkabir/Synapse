import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { Magnetic } from "@/components/motion/Magnetic";
import { cn } from "@/lib/cn";

import { Arrow } from "./Arrow";

type Variant = "primary" | "outline" | "ghost";

const base =
  "group/btn relative inline-flex items-center justify-center gap-3 overflow-hidden rounded-full font-medium tracking-[-0.015em] transition-colors duration-500 ease-[var(--ease-expo)] disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<Variant, string> = {
  primary: "bg-neural text-carbon",
  outline: "border border-line-strong text-fg hover:border-fg",
  ghost: "text-fg",
};

const sizes = {
  md: "h-12 px-6 text-[0.9375rem]",
  lg: "h-14 px-7 text-base md:h-16 md:px-9 md:text-[1.0625rem]",
};

type CommonProps = {
  variant?: Variant;
  size?: keyof typeof sizes;
  arrow?: "right" | "up-right" | "down" | false;
  magnetic?: boolean;
  children: ReactNode;
  className?: string;
};

const fills: Record<Variant, { fill: string; text: string }> = {
  primary: { fill: "bg-carbon", text: "group-hover/btn:text-neural" },
  outline: { fill: "bg-fg", text: "group-hover/btn:text-bg" },
  ghost: { fill: "hidden", text: "" },
};

function Inner({ children, arrow, variant }: { children: ReactNode; arrow: CommonProps["arrow"]; variant: Variant }) {
  const f = fills[variant];
  return (
    <>
      {/* Fill that rises on hover: a transmission across the surface */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-0 translate-y-[101%] rounded-[inherit] transition-transform duration-700 ease-[var(--ease-expo)] group-hover/btn:translate-y-0",
          f.fill,
        )}
      />
      <span
        data-magnetic-inner
        className={cn("relative z-10 inline-flex items-center gap-3 transition-colors duration-500", f.text)}
      >
        {children}
        {arrow ? <Arrow direction={arrow} className="transition-transform duration-500 group-hover/btn:translate-x-0.5" /> : null}
      </span>
    </>
  );
}

type ButtonLinkProps = CommonProps & Omit<ComponentProps<typeof Link>, "className" | "children">;

/** Primary call-to-action link. Internal routes use client navigation. */
export function ButtonLink({
  variant = "primary",
  size = "md",
  arrow = "right",
  magnetic = true,
  className,
  children,
  ...props
}: ButtonLinkProps) {
  const classes = cn(base, variants[variant], sizes[size], className);
  const link = (
    <Link className={classes} {...props}>
      <Inner arrow={arrow} variant={variant}>{children}</Inner>
    </Link>
  );
  return magnetic ? <Magnetic>{link}</Magnetic> : link;
}

type ButtonProps = CommonProps & Omit<ComponentProps<"button">, "className" | "children">;

export function Button({
  variant = "primary",
  size = "md",
  arrow = "right",
  magnetic = false,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const button = (
    <button type={type} className={cn(base, variants[variant], sizes[size], className)} {...props}>
      <Inner arrow={arrow} variant={variant}>{children}</Inner>
    </button>
  );
  return magnetic ? <Magnetic>{button}</Magnetic> : button;
}

/** External link that opens in a new tab with the appropriate safeguards. */
export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn("inline-flex items-center gap-2", className)}>
      {children}
      <Arrow direction="up-right" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
