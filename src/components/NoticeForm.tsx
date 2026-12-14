"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { postJson } from "@/lib/client-api";
import { LIMITS } from "@/lib/limits";

type Status = { kind: "idle" | "busy" | "error"; message: string };

/** 선생님 전용 공지 작성 폼 (저장은 서버가 선생님 계정인지 다시 확인해요) */
export function NoticeForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle", message: "" });
  const busy = status.kind === "busy";

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim()) {
      setStatus({ kind: "error", message: "제목을 입력해 주세요." });
      return;
    }
    if (!content.trim()) {
      setStatus({ kind: "error", message: "내용을 입력해 주세요." });
      return;
    }
    setStatus({ kind: "busy", message: "" });
    const result = await postJson("/api/notices", { title, content, isPinned });
    if (!result.ok) {
      setStatus({ kind: "error", message: result.message });
      return;
    }
    router.push(result.id ? `/notices#notice-${result.id}` : "/notices");
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="card space-y-5 p-5 sm:p-6" noValidate>
      <div>
        <label htmlFor="notice-title" className="mb-1 block text-sm font-bold">
          제목 <span className="font-normal text-slate-500">({LIMITS.noticeTitle.max}자 이내)</span>
        </label>
        <input
          id="notice-title"
          className="input"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={LIMITS.noticeTitle.max}
          placeholder="예) 다음 주 수업 안내"
          autoComplete="off"
          required
        />
      </div>

      <div>
        <label htmlFor="notice-content" className="mb-1 block text-sm font-bold">
          내용
        </label>
        <textarea
          id="notice-content"
          className="input min-h-56 resize-y leading-relaxed"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          maxLength={LIMITS.noticeContent.max}
          placeholder={"예) 다음 주에는 $x^2+1$ 의 그래프를 배워요."}
          required
        />
        <div className="mt-1 flex flex-wrap items-start justify-between gap-2 text-xs text-slate-500">
          <p>
            수식은 <code className="rounded bg-slate-100 px-1">$x^2+1$</code> 처럼 $ 사이에 써요.
          </p>
          <p>
            {content.length} / {LIMITS.noticeContent.max}
          </p>
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border-2 border-slate-300 bg-white px-3.5 py-3 text-sm font-bold has-[:checked]:border-ink has-[:checked]:bg-amber-50">
        <input
          type="checkbox"
          checked={isPinned}
          onChange={(event) => setIsPinned(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-violet-600"
        />
        <span>📌 중요 공지로 맨 위에 고정하기</span>
      </label>

      {status.kind === "error" && (
        <p role="alert" className="animate-wiggle rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700">
          {status.message}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row-reverse sm:items-center sm:justify-between">
        <button type="submit" className="btn btn-primary py-3" disabled={busy}>
          {busy ? "올리는 중…" : "📢 공지 올리기"}
        </button>
        <Link href="/notices" className="text-center text-sm font-bold text-slate-500 underline underline-offset-2">
          취소
        </Link>
      </div>
    </form>
  );
}
