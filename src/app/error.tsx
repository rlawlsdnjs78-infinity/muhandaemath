"use client";

import Link from "next/link";

import { GENERIC_ERROR_MESSAGE } from "@/lib/limits";

/**
 * 오류 화면: 오류 내용(error.message, 데이터베이스·코드 정보)은 절대 보여 주지 않아요.
 */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="card mx-auto max-w-md p-8 text-center">
      <p className="text-5xl" aria-hidden="true">
        😵
      </p>
      <h1 className="mt-3 text-2xl font-black">앗, 문제가 생겼어요</h1>
      <p className="mt-2 text-slate-600">{GENERIC_ERROR_MESSAGE}</p>
      <div className="mt-6 flex justify-center gap-2">
        <button type="button" className="btn btn-primary" onClick={() => retry()}>
          다시 시도
        </button>
        <Link href="/" className="btn btn-white">
          홈으로
        </Link>
      </div>
    </div>
  );
}
