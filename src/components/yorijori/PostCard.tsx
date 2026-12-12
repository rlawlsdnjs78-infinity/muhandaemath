import { MathText } from "@/components/MathText";
import { formatDate } from "@/lib/format";
import { CATEGORY_STYLE } from "@/lib/limits";
import type { Post } from "@/lib/types";

/** 요리조리 글 하나 (사용자 글은 모두 '글자 그대로' 표시) */
export function PostCard({ post }: { post: Post }) {
  const style = CATEGORY_STYLE[post.category];
  const comment = post.teacher_comment?.trim();

  return (
    <details id={`post-${post.id}`} className="group card overflow-hidden">
      <summary className="flex items-start gap-3 px-4 py-3.5 hover:bg-violet-50/60 sm:px-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`chip ${style.badge}`}>
              <span aria-hidden="true">{style.emoji}</span>
              {post.category}
            </span>
            {comment && (
              <span className="chip border-emerald-500 bg-emerald-100 text-emerald-800">👩‍🏫 선생님 코멘트</span>
            )}
          </div>
          <p className="mt-1.5 font-black sm:text-lg">{post.title}</p>
          <p className="mt-0.5 text-xs font-semibold text-slate-500">
            {post.nickname} · <time dateTime={post.created_at}>{formatDate(post.created_at)}</time>
          </p>
        </div>
        <span
          aria-hidden="true"
          className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-white text-sm transition group-open:rotate-180"
        >
          ▼
        </span>
      </summary>

      <div className="space-y-4 border-t-2 border-dashed border-slate-300 px-4 py-4 sm:px-5">
        <MathText text={post.content} className="leading-relaxed" />

        {comment && (
          <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-3.5">
            <p className="mb-1.5 flex flex-wrap items-center gap-2 text-sm font-black text-emerald-800">
              👩‍🏫 선생님 코멘트
              {post.teacher_commented_at && (
                <time dateTime={post.teacher_commented_at} className="text-xs font-semibold text-emerald-700/80">
                  {formatDate(post.teacher_commented_at)}
                </time>
              )}
            </p>
            <MathText text={comment} className="text-sm leading-relaxed" />
          </div>
        )}
      </div>
    </details>
  );
}
