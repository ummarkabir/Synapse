"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";

const items = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/companies", label: "Companies" },
  { href: "/admin/ecosystem", label: "Ecosystem" },
  { href: "/admin/details", label: "Synapse details" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin">
      <ul className="grid grid-cols-2 gap-1 px-3 pb-3 sm:flex lg:flex-col lg:pb-0">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="min-w-0 shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[0.9375rem] transition-colors",
                  active ? "bg-white/10 text-offwhite" : "text-mute hover:bg-white/5 hover:text-offwhite",
                )}
              >
                <span aria-hidden="true" className={cn("size-1.5 rounded-full", active ? "bg-neural" : "bg-transparent")} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
