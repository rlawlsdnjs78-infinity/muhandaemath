"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { loginHref } from "@/lib/auth-paths";
import type { MemberView } from "@/lib/member-types";

/** 머리글 오른쪽 위: 로그인 / 닉네임 정하기 / 내 닉네임 */
export function AccountButton({ member }: { member: MemberView }) {
  const pathname = usePathname();
  const base =
    "inline-flex max-w-[11rem] items-center gap-1.5 rounded-2xl border-2 border-ink px-3 py-1.5 text-sm font-bold shadow-pop-sm transition hover:-translate-y-0.5";

  if (member.status === "member") {
    return (
      <Link
        href="/account"
        aria-current={pathname === "/account" ? "page" : undefined}
        className={`${base} bg-emerald-100`}
        title="내 계정"
      >
        <span aria-hidden="true">👤</span>
        <span className="truncate">{member.nickname}</span>
      </Link>
    );
  }

  if (member.status === "pending") {
    return (
      <Link href="/account" className={`${base} bg-amber-200`}>
        <span aria-hidden="true">✏️</span>
        <span className="whitespace-nowrap">닉네임 정하기</span>
      </Link>
    );
  }

  // 로그인 화면에서 다시 로그인 화면으로 가는 주소는 만들지 않아요.
  const href = pathname === "/login" || pathname === "/account" ? "/login" : loginHref(pathname);
  return (
    <Link href={href} className={`${base} bg-white`}>
      <span aria-hidden="true">🔑</span>
      <span className="whitespace-nowrap">로그인</span>
    </Link>
  );
}
