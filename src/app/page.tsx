import Link from "next/link";
import { connection } from "next/server";

import { Leaderboard } from "@/components/games/Leaderboard";
import { MathExcerpt } from "@/components/MathText";
import { EmptyState, LoadFailed } from "@/components/StatusMessages";
import { getAllLeaderboards } from "@/lib/data/leaderboard";
import { getNotices, getPosts } from "@/lib/data/queries";
import { formatDate, formatShortDate } from "@/lib/format";
import { GAME_IDS, GAMES } from "@/lib/games";
import { CATEGORY_STYLE } from "@/lib/limits";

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
      {/* 화면에는 보이지 않지만, 화면 읽기 프로그램이 이 페이지의 제목으로 읽어요. */}
      <h1 className="sr-only">무한대수학반 홈</h1>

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
