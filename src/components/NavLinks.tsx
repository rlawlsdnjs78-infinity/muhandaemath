"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { GAME_IDS, GAMES } from "@/lib/games";

const NAV_ITEMS = [
  { href: "/", label: "홈", emoji: "🏠" },
  { href: "/games", label: "미니게임", emoji: "🎮" },
  { href: "/notices", label: "공지사항", emoji: "📢" },
  { href: "/yorijori", label: "요리조리", emoji: "🔍" },
] as const;

type NavItem = (typeof NAV_ITEMS)[number];

/** 미니게임 펼침 메뉴: (솔로) 1인용 게임 / (멀티) 각자 접속해서 함께하는 온라인 게임 */
const MODE_TEXT = {
  single: { tag: "(솔로)", tagClass: "text-amber-600", hint: "혼자 기록에 도전하는 1인용 게임" },
  multi: { tag: "(멀티)", tagClass: "text-sky-600", hint: "여러 명이 각자 접속해서 겨루는 온라인 게임" },
} as const;

function linkClass(active: boolean): string {
  return `flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-2 py-1.5 text-sm font-bold transition sm:flex-row sm:gap-1.5 sm:px-3.5 sm:py-2 ${
    active ? "border-ink bg-amber-300 shadow-pop-sm" : "border-transparent hover:border-ink hover:bg-violet-50"
  }`;
}

function LinkBody({ item }: { item: NavItem }) {
  return (
    <>
      <span aria-hidden="true" className="text-lg leading-none sm:text-base">
        {item.emoji}
      </span>
      <span className="whitespace-nowrap">{item.label}</span>
    </>
  );
}

/**
 * 미니게임 메뉴
 * - 마우스를 올리면 게임 목록이 펼쳐지고, 게임을 누르면 그 게임 화면으로 바로 가요.
 * - 키보드(Tab)로 메뉴에 오면 펼쳐지고, Esc로 닫혀요.
 * - 휴대폰처럼 마우스가 없으면 펼치지 않고 미니게임 화면으로 가요. (그 화면 위쪽에서 게임을 고를 수 있어요)
 */
function GamesNavItem({ item, active }: { item: NavItem; active: boolean }) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const skipFocusOpen = useRef(false);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const menuId = useId();

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const show = () => {
    window.clearTimeout(closeTimer.current);
    setOpen(true);
  };
  // 메뉴로 마우스를 옮기는 동안 닫히지 않게 조금 기다려요.
  const hideSoon = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 150);
  };
  const close = () => {
    window.clearTimeout(closeTimer.current);
    setOpen(false);
  };

  return (
    // 넓은 화면: 메뉴 버튼 바로 아래 가운데 / 좁은 화면: 메뉴 줄 전체 너비
    <li
      className="sm:relative"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") show();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") hideSoon();
      }}
      onFocus={(event) => {
        // 키보드로 왔을 때만 펼쳐요. (휴대폰에서 누를 때는 펼치지 않아요)
        if (skipFocusOpen.current) {
          skipFocusOpen.current = false;
          return;
        }
        if (event.target.matches(":focus-visible")) show();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          close();
          if (document.activeElement !== linkRef.current) {
            skipFocusOpen.current = true;
            linkRef.current?.focus();
          }
        }
      }}
    >
      <Link
        ref={linkRef}
        href={item.href}
        aria-current={active ? "page" : undefined}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={linkClass(active)}
        onClick={close}
      >
        <LinkBody item={item} />
        <span aria-hidden="true" className={`hidden text-xs transition pointer-fine:sm:inline ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </Link>

      {open && (
        // pt-2: 메뉴와 버튼 사이 틈에서도 마우스가 '메뉴 안'에 있도록 해요.
        <div
          id={menuId}
          className="absolute inset-x-0 top-full z-50 pt-2 sm:inset-x-auto sm:left-1/2 sm:w-[22rem] sm:-translate-x-1/2"
        >
          <ul aria-label="미니게임 목록" className="animate-pop rounded-2xl border-2 border-ink bg-white p-1.5 shadow-pop">
            {GAME_IDS.map((game) => {
              const info = GAMES[game];
              const mode = MODE_TEXT[info.mode];
              return (
                <li key={game}>
                  <Link
                    href={`/games?game=${game}`}
                    onClick={close}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-left outline-none hover:bg-violet-50 focus-visible:bg-violet-100 focus-visible:ring-2 focus-visible:ring-violet-400"
                  >
                    <span aria-hidden="true" className="text-2xl leading-none">
                      {info.emoji}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-black">
                        <span className={mode.tagClass}>{mode.tag}</span> {info.title}
                      </span>
                      <span className="block text-xs font-semibold text-slate-500 [word-break:keep-all]">{mode.hint}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </li>
  );
}

export function NavLinks() {
  const pathname = usePathname();

  return (
    <nav aria-label="주요 메뉴" className="w-full sm:w-auto">
      <ul className="relative grid grid-cols-4 gap-1.5 sm:flex sm:gap-2">
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          if (item.href === "/games") return <GamesNavItem key={item.href} item={item} active={active} />;
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={active ? "page" : undefined} className={linkClass(active)}>
                <LinkBody item={item} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
