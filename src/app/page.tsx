import Link from "next/link";
import { connection } from "next/server";

import { EmptyState, LoadFailed } from "@/components/StatusMessages";
import { getNotices } from "@/lib/data/queries";
import { formatShortDate } from "@/lib/format";

export default async function HomePage() {
  await connection(); // 빌드할 때가 아니라 방문할 때마다 최신 데이터를 읽어요.
  const notices = await getNotices(3);

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* 화면에는 보이지 않지만, 화면 읽기 프로그램이 이 페이지의 제목으로 읽어요. */}
      <h1 className="sr-only">무한대수학반 홈</h1>

      {/* 공지사항 (최근 3개) */}
      <section>
        <div className="mb-3 flex items-end justify-between gap-2">
          <h2 className="section-title">
            <span aria-hidden="true">📢</span>
            공지사항
          </h2>
          <Link href="/notices" className="shrink-0 text-sm font-bold text-violet-700 hover:underline">
            전체 공지 보기 →
          </Link>
        </div>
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
    </div>
  );
}
