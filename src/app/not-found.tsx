import Link from "next/link";

import { InfinityLogo } from "@/components/InfinityLogo";

export default function NotFound() {
  return (
    <div className="card mx-auto max-w-md p-8 text-center">
      <InfinityLogo className="mx-auto h-16 w-32" gradientId="logo-404" />
      <h1 className="mt-4 text-2xl font-black">페이지를 찾을 수 없어요</h1>
      <p className="mt-2 text-slate-600">이 페이지는 무한대 너머로 사라졌나 봐요. ∞</p>
      <Link href="/" className="btn btn-primary mt-6">
        🏠 홈으로 가기
      </Link>
    </div>
  );
}
