"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Highlights the active section. Client component so it can read the current path.
export function NavLink({ href, label, icon }: { href: string; label: string; icon?: React.ReactNode }) {
  const path = usePathname();
  const active = href === "/" ? path === "/" : path.startsWith(href);
  return (
    <Link href={href} className={`nav-link${active ? " active" : ""}`}>
      {icon}
      <span>{label}</span>
    </Link>
  );
}
