import Link from "next/link";

import type { MemberView } from "@/lib/member-types";

import { AccountButton } from "./AccountButton";
import { InfinityLogo } from "./InfinityLogo";
import { NavLinks } from "./NavLinks";

export function SiteHeader({ member }: { member: MemberView }) {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
        <Link href="/" className="group flex items-center gap-2" aria-label="무한대수학반 홈">
          <InfinityLogo className="h-9 w-[4.5rem] transition group-hover:scale-105" gradientId="logo-header" />
          <span className="bg-gradient-to-r from-violet-600 via-pink-500 to-amber-500 bg-clip-text text-xl font-black tracking-tight text-transparent sm:text-2xl">
            무한대수학반
          </span>
        </Link>
        {/* 휴대폰: 로고 오른쪽 / 넓은 화면: 메뉴 오른쪽 */}
        <div className="sm:order-last">
          <AccountButton member={member} />
        </div>
        <NavLinks />
      </div>
    </header>
  );
}
