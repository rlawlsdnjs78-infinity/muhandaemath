import { InfinityLogo } from "./InfinityLogo";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t-2 border-ink bg-white/80">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-2 px-4 py-6 text-center text-sm text-slate-600">
        <InfinityLogo className="h-6 w-12" gradientId="logo-footer" animated={false} />
        <p className="font-bold text-ink">∞ 무한대수학반 · 끝없이 궁금해하고, 함께 탐구해요</p>
        <p>🔒 이 사이트에는 실명·전화번호·주소 같은 개인정보를 쓰지 마세요. 닉네임만 사용해요.</p>
      </div>
    </footer>
  );
}
