"use client";

import "./globals.css";

/** 레이아웃까지 실패했을 때 보이는 화면 — 오류 내용은 숨기고 일반 문구만 보여 줘요. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ko">
      <body className="flex min-h-screen items-center justify-center p-4">
        <title>잠시 후 다시 시도해 주세요 | 무한대수학반</title>
        <div className="card max-w-md p-8 text-center">
          <p className="text-5xl" aria-hidden="true">
            ∞
          </p>
          <h1 className="mt-3 text-2xl font-black">앗, 문제가 생겼어요</h1>
          <p className="mt-2 text-slate-600">잠시 후 다시 시도해 주세요.</p>
          <button type="button" className="btn btn-primary mt-6" onClick={() => retry()}>
            다시 시도
          </button>
        </div>
      </body>
    </html>
  );
}
