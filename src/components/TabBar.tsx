"use client";
/* The app's bottom navigation: five places, always one tap away, sized for the thumb. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PixelIcon } from "./PixelIcon";

const TABS = [
  { href: "/hoje", label: "Hoje", icon: "hoje", also: ["/checkin", "/acoes"] },
  { href: "/semana", label: "Semana", icon: "semana", also: [] },
  { href: "/metas", label: "Metas", icon: "metas", also: [] },
  { href: "/mundo", label: "Mundo", icon: "mundo", also: [] },
  { href: "/eu", label: "Eu", icon: "eu", also: ["/conta"] },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Navegação principal">
      {TABS.map((t) => {
        const on = path === t.href || path.startsWith(t.href + "/") || t.also.some((a) => path.startsWith(a));
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className="tab">
            <PixelIcon name={t.icon} />
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
