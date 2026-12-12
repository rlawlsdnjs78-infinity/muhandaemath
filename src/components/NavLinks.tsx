"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "홈", emoji: "🏠" },
  { href: "/games", label: "미니게임", emoji: "🎮" },
  { href: "/notices", label: "공지사항", emoji: "📢" },
  { href: "/yorijori", label: "요리조리", emoji: "🔍" },
] as const;

export function NavLinks() {
  const pathname = usePathname();

  return (
    <nav aria-label="주요 메뉴" className="w-full sm:w-auto">
      <ul className="grid grid-cols-4 gap-1.5 sm:flex sm:gap-2">
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-2 py-1.5 text-sm font-bold transition sm:flex-row sm:gap-1.5 sm:px-3.5 sm:py-2 ${
                  active
                    ? "border-ink bg-amber-300 shadow-pop-sm"
                    : "border-transparent hover:border-ink hover:bg-violet-50"
                }`}
              >
                <span aria-hidden="true" className="text-lg leading-none sm:text-base">
                  {item.emoji}
                </span>
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
