import { MathText } from "@/components/MathText";
import { formatDate } from "@/lib/format";
import type { Notice } from "@/lib/types";

/** 공지 하나: 제목을 누르면 내용이 펼쳐져요. (<details> 사용, 자바스크립트 없이도 동작) */
export function NoticeItem({ notice }: { notice: Notice }) {
  return (
    <details
      id={`notice-${notice.id}`}
      className={`group card overflow-hidden ${notice.is_pinned ? "bg-amber-50" : ""}`}
    >
      <summary className="flex items-center gap-3 px-4 py-3.5 hover:bg-violet-50/60 sm:px-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {notice.is_pinned && (
              <span className="chip border-rose-400 bg-rose-100 text-rose-700">📌 중요</span>
            )}
            <span className="font-black sm:text-lg">{notice.title}</span>
          </div>
          <time dateTime={notice.created_at} className="mt-0.5 block text-xs font-semibold text-slate-500">
            {formatDate(notice.created_at)}
          </time>
        </div>
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-white text-sm transition group-open:rotate-180"
        >
          ▼
        </span>
      </summary>
      <div className="border-t-2 border-dashed border-slate-300 px-4 py-4 sm:px-5">
        {notice.content ? (
          <MathText text={notice.content} className="leading-relaxed" />
        ) : (
          <p className="text-sm text-slate-500">내용이 없어요.</p>
        )}
      </div>
    </details>
  );
}
