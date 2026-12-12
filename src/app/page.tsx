import Link from "next/link";
import { connection } from "next/server";

import { Leaderboard } from "@/components/games/Leaderboard";
import { InfinityLogo } from "@/components/InfinityLogo";
import { MathExcerpt } from "@/components/MathText";
import { EmptyState, LoadFailed } from "@/components/StatusMessages";
import { getAllLeaderboards } from "@/lib/data/leaderboard";
import { getNotices, getPosts } from "@/lib/data/queries";
import { formatDate, formatShortDate } from "@/lib/format";
import { GAME_IDS, GAMES } from "@/lib/games";
import { CATEGORY_STYLE } from "@/lib/limits";

const FLOATING_SYMBOLS = [
  { symbol: "π", className: "left-[6%] top-[14%] text-pink-400" },
  { symbol: "∑", className: "right-[8%] top-[10%] text-sky-400 [animation-delay:-2s]" },
  { symbol: "√", className: "left-[12%] bottom-[12%] text-amber-400 [animation-delay:-4s]" },
  { symbol: "÷", className: "right-[14%] bottom-[16%] text-emerald-400 [animation-delay:-1s]" },
  { symbol: "x²", className: "right-[38%] top-[6%] text-violet-300 [animation-delay:-3s]" },
];

function SectionHeader({ emoji, title, href, linkLabel }: { emoji: string; title: string; href: string; linkLabel: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-2">
      <h2 className="section-title">
        <span aria-hidden="true">{emoji}</span>
        {title}
      </h2>
      <Link href={href} className="shrink-0 text-sm font-bold text-violet-700 hover:underline">
        {linkLabel} →
      </Link>
    </div>
  );
}

export default async function HomePage() {
  await connection(); // 빌드할 때가 아니라 방문할 때마다 최신 데이터를 읽어요.
  const [notices, leaderboards, posts] = await Promise.all([
    getNotices(3),
    getAllLeaderboards(5),
    getPosts({ pageSize: 3 }),
  ]);

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* 소개 */}
      <section className="relative overflow-hidden rounded-[2rem] border-2 border-ink bg-gradient-to-br from-violet-200 via-pink-100 to-amber-100 px-5 py-10 shadow-pop-lg sm:px-10 sm:py-14">
        {FLOATING_SYMBOLS.map((item) => (
          <span
            key={item.symbol}
            aria-hidden="true"
            className={`pointer-events-none absolute animate-float select-none font-black opacity-70 text-3xl sm:text-5xl ${item.className}`}
          >
            {item.symbol}
          </span>
        ))}
        <div className="relative mx-auto max-w-2xl text-center">
          <InfinityLogo className="mx-auto h-20 w-40 drop-shadow sm:h-24 sm:w-48" gradientId="logo-hero" />
          <h1 className="mt-4 text-3xl font-black leading-tight sm:text-5xl">
            무한대수학반에
            <br className="sm:hidden" /> 오신 걸 환영해요!
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-700 sm:text-lg">
            <strong>∞ 무한대</strong>처럼 끝없이 궁금해하고, 끝없이 도전하는 수학 교실이에요.
            <br className="hidden sm:block" /> 미니게임으로 계산 감각을 깨우고, 요리조리 게시판에서 문제와 아이디어를 함께 나눠요.
          </p>
          <ul className="mt-5 flex flex-wrap justify-center gap-2 text-sm font-bold">
            <li className="rounded-full border-2 border-ink bg-white px-3 py-1">⚡ 계산력 쑥쑥</li>
            <li className="rounded-full border-2 border-ink bg-white px-3 py-1">🔍 요리조리 탐구</li>
            <li className="rounded-full border-2 border-ink bg-white px-3 py-1">🤝 함께 성장</li>
          </ul>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/games" className="btn btn-primary px-7 py-3 text-lg">
              🎮 미니게임 하러 가기
            </Link>
            <Link href="/yorijori" className="btn btn-yellow px-7 py-3 text-lg">
              🔍 요리조리 구경하기
            </Link>
          </div>
        </div>
      </section>

      {/* 최근 공지 */}
      <section>
        <SectionHeader emoji="📢" title="최근 공지" href="/notices" linkLabel="공지 전체 보기" />
        {notices.failed ? (
          <LoadFailed what="공지사항" />
        ) : notices.items.length === 0 ? (
          <EmptyState>아직 공지가 없어요.</EmptyState>
        ) : (
          <ul className="card divide-y-2 divide-dashed divide-slate-200 overflow-hidden">
            {notices.items.map((notice) => (
              <li key={notice.id}>
                <Link
                  href={`/notices#notice-${notice.id}`}
                  className="flex items-center gap-3 px-4 py-3.5 hover:bg-violet-50 sm:px-5"
                >
                  {notice.is_pinned && (
                    <span className="chip shrink-0 border-rose-400 bg-rose-100 text-rose-700">📌 중요</span>
                  )}
                  <span className="min-w-0 flex-1 truncate font-bold">{notice.title}</span>
                  <time dateTime={notice.created_at} className="shrink-0 text-xs font-semibold text-slate-500">
                    {formatShortDate(notice.created_at)}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 명예의 전당 */}
      <section>
        <SectionHeader emoji="🏆" title="명예의 전당 TOP 5" href="/games" linkLabel="도전하러 가기" />
        {leaderboards.failed && GAME_IDS.every((game) => leaderboards.boards[game].length === 0) ? (
          <LoadFailed what="명예의 전당" />
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {GAME_IDS.map((game) => (
              <div key={game} className="card p-4">
                <Link href={`/games?game=${game}`} className="mb-3 flex items-center gap-2 font-black hover:text-violet-700">
                  <span aria-hidden="true" className="text-2xl">
                    {GAMES[game].emoji}
                  </span>
                  {GAMES[game].shortTitle}
                </Link>
                <Leaderboard game={game} entries={leaderboards.boards[game]} compact />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 요리조리 최신 글 */}
      <section>
        <SectionHeader emoji="🔍" title="요리조리 최신 글" href="/yorijori" linkLabel="글 전체 보기" />
        {posts.failed ? (
          <LoadFailed what="요리조리 글" />
        ) : posts.items.length === 0 ? (
          <EmptyState>아직 글이 없어요. 첫 번째 탐구 글을 올려 보세요! ✨</EmptyState>
        ) : (
          <ul className="grid gap-4 md:grid-cols-3">
            {posts.items.map((post) => (
              <li key={post.id}>
                <Link
                  href={`/yorijori#post-${post.id}`}
                  className="card flex h-full flex-col gap-2 p-4 transition hover:-translate-y-1 hover:shadow-pop-lg"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`chip ${CATEGORY_STYLE[post.category].badge}`}>
                      <span aria-hidden="true">{CATEGORY_STYLE[post.category].emoji}</span>
                      {post.category}
                    </span>
                    {post.teacher_comment?.trim() && (
                      <span className="chip border-emerald-500 bg-emerald-100 text-emerald-800">👩‍🏫 코멘트</span>
                    )}
                  </div>
                  <p className="line-clamp-2 font-black">{post.title}</p>
                  <MathExcerpt text={post.content} max={80} className="line-clamp-2 flex-1 text-sm text-slate-600" />
                  <p className="text-xs font-semibold text-slate-500">
                    {post.nickname} · {formatDate(post.created_at)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
