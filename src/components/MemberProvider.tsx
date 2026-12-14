"use client";

import Link from "next/link";
import { createContext, useContext } from "react";

import type { MemberView } from "@/lib/member-types";

/**
 * 회원 상태를 글쓰기·점수 저장·대결 화면에 알려 줘요.
 * 서버(layout.tsx)가 로그인 쿠키를 확인해서 넣어 주고, 계정 id·이메일은 들어 있지 않아요.
 */
const MemberContext = createContext<MemberView>({ status: "guest" });

export function MemberProvider({ member, children }: { member: MemberView; children: React.ReactNode }) {
  return <MemberContext.Provider value={member}>{children}</MemberContext.Provider>;
}

export function useMember(): MemberView {
  return useContext(MemberContext);
}

/** 회원이면 닉네임 입력 칸 대신 보여 주는 표시 */
export function MemberNickname({ nickname, className }: { nickname: string; className?: string }) {
  return (
    <p
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-3.5 py-2.5 text-sm ${className ?? ""}`}
    >
      <span className="font-bold text-emerald-900">
        <span aria-hidden="true">👤 </span>
        {nickname}
      </span>
      <span className="chip border-emerald-500 bg-white text-emerald-800">회원</span>
      <Link href="/account" className="ml-auto text-xs font-bold text-violet-700 underline underline-offset-2">
        닉네임 바꾸기
      </Link>
    </p>
  );
}

/** 로그인하지 않은 학생에게 보여 주는 짧은 안내 */
export function LoginHint({ next, pending }: { next: string; pending: boolean }) {
  if (pending) {
    return (
      <p className="text-xs text-slate-600">
        구글 로그인은 했지만 아직 회원가입이 끝나지 않았어요.{" "}
        <Link href={`/account?next=${encodeURIComponent(next)}`} className="font-bold text-violet-700 underline underline-offset-2">
          닉네임 정하기
        </Link>
      </p>
    );
  }
  return (
    <p className="text-xs text-slate-600">
      회원이면{" "}
      <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-bold text-violet-700 underline underline-offset-2">
        로그인
      </Link>
      해서 내 닉네임으로 남길 수 있어요.
    </p>
  );
}
