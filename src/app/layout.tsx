import type { Metadata, Viewport } from "next";
import { connection } from "next/server";

import { MemberProvider } from "@/components/MemberProvider";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getMemberViewSafe } from "@/lib/members";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "무한대수학반 ∞",
    template: "%s | 무한대수학반 ∞",
  },
  description: "끝없이 궁금해하고 함께 탐구하는 수학 교실, 무한대수학반",
  // 학생 글이 검색 엔진에 노출되지 않도록 기본값은 '수집 안 함'
  robots: { index: false, follow: false },
  referrer: "strict-origin-when-cross-origin",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#8b5cf6",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // 요청마다 새로운 CSP nonce를 쓰려면 모든 페이지를 요청 시점에 렌더링해야 해요.
  await connection();
  // 로그인 상태 (로그인 쿠키가 없는 방문자는 Supabase에 묻지 않아요)
  const member = await getMemberViewSafe();

  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-amber-300 focus:px-4 focus:py-2 focus:font-bold"
        >
          본문으로 바로가기
        </a>
        <SiteHeader member={member} />
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-10">
          <MemberProvider member={member}>{children}</MemberProvider>
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
