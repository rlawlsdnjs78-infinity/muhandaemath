"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Honeypot } from "@/components/Honeypot";
import { MathText } from "@/components/MathText";
import { LoginHint, MemberNickname, useMember } from "@/components/MemberProvider";
import { PrivacyNotice } from "@/components/StatusMessages";
import { postJson } from "@/lib/client-api";
import { CATEGORY_STYLE, LIMITS, POST_CATEGORIES, type PostCategory } from "@/lib/limits";
import { readSavedNickname, saveNickname } from "@/lib/nickname-storage";

type Status = "idle" | "saving" | "saved" | "error";

/**
 * 요리조리 글쓰기
 * 브라우저 검사는 편의용이에요. 실제로 저장할지는 서버(/api/posts)가 다시 검사해서 결정해요.
 */
export function PostForm() {
  const router = useRouter();
  const member = useMember();
  const [open, setOpen] = useState(false);
  const [nickname, setNickname] = useState("");
  const [category, setCategory] = useState<PostCategory | "">("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [website, setWebsite] = useState("");
  const [preview, setPreview] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // 회원이면 회원 닉네임을 써요. (서버도 회원 닉네임으로 다시 정해요)
    const isMember = member.status === "member";
    const values = {
      nickname: isMember ? member.nickname : nickname.trim(),
      title: title.trim(),
      content: content.trim(),
    };
    if (!values.nickname || !category || !values.title || !values.content) {
      setStatus("error");
      setMessage("닉네임, 분류, 제목, 내용을 모두 채워 주세요.");
      return;
    }

    setStatus("saving");
    const result = await postJson("/api/posts", { ...values, category, website });
    if (result.ok) {
      if (!isMember) saveNickname(values.nickname);
      setStatus("saved");
      setMessage(result.message);
      setOpen(false);
      setTitle("");
      setContent("");
      setCategory("");
      setPreview(false);
      router.refresh(); // 새 글이 목록에 보이도록 다시 불러오기
    } else {
      setStatus("error");
      setMessage(result.message);
    }
  };

  if (!open) {
    return (
      <div className="space-y-3">
        {status === "saved" && (
          <p role="status" className="animate-pop rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-4 py-3 font-bold text-emerald-800">
            ✅ {message}
          </p>
        )}
        <button
          type="button"
          className="btn btn-primary w-full py-3 text-lg sm:w-auto"
          onClick={() => {
            setOpen(true);
            setStatus("idle");
            if (!nickname && member.status !== "member") setNickname(readSavedNickname());
          }}
        >
          ✏️ 새 글 쓰기
        </button>
        {member.status !== "member" && <LoginHint next="/yorijori" pending={member.status === "pending"} />}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="card relative space-y-4 p-4 sm:p-6" noValidate>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-black">✏️ 새 글 쓰기</h2>
        <button type="button" className="btn btn-white px-3 py-1.5 text-sm" onClick={() => setOpen(false)}>
          닫기
        </button>
      </div>

      <PrivacyNotice />

      <div className="grid gap-4 sm:grid-cols-2">
        {member.status === "member" ? (
          <div>
            <p className="mb-1 block text-sm font-bold">닉네임</p>
            <MemberNickname nickname={member.nickname} />
          </div>
        ) : (
          <div>
            <label htmlFor="post-nickname" className="mb-1 block text-sm font-bold">
              닉네임 <span className="font-normal text-slate-500">(1~{LIMITS.nickname.max}자)</span>
            </label>
            <input
              id="post-nickname"
              className="input"
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              maxLength={LIMITS.nickname.max}
              placeholder="예) 피타고라스123"
              autoComplete="off"
              required
            />
          </div>
        )}

        <fieldset>
          <legend className="mb-1 block text-sm font-bold">분류</legend>
          <div className="flex gap-2">
            {POST_CATEGORIES.map((item) => (
              <label
                key={item}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-2xl border-2 px-2 py-2.5 text-sm font-bold transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-amber-300 ${
                  category === item ? "border-ink bg-amber-300 shadow-pop-sm" : "border-slate-300 bg-white hover:border-ink"
                }`}
              >
                <input
                  type="radio"
                  name="category"
                  value={item}
                  checked={category === item}
                  onChange={() => setCategory(item)}
                  className="sr-only"
                />
                <span aria-hidden="true">{CATEGORY_STYLE[item].emoji}</span>
                {item}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div>
        <label htmlFor="post-title" className="mb-1 block text-sm font-bold">
          제목 <span className="font-normal text-slate-500">(1~{LIMITS.title.max}자)</span>
        </label>
        <input
          id="post-title"
          className="input"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={LIMITS.title.max}
          placeholder="예) 1부터 100까지 더하면 얼마일까요?"
          autoComplete="off"
          required
        />
      </div>

      <div>
        <div className="mb-1 flex items-end justify-between gap-2">
          <label htmlFor="post-content" className="block text-sm font-bold">
            내용 <span className="font-normal text-slate-500">(1~{LIMITS.content.max}자)</span>
          </label>
          <button
            type="button"
            className="text-xs font-bold text-violet-700 underline underline-offset-2"
            onClick={() => setPreview((value) => !value)}
            aria-pressed={preview}
          >
            {preview ? "✏️ 다시 쓰기" : "👀 수식 미리보기"}
          </button>
        </div>
        {preview ? (
          <div className="min-h-40 rounded-2xl border-2 border-dashed border-violet-400 bg-violet-50 px-4 py-3">
            {content.trim() ? <MathText text={content} /> : <p className="text-sm text-slate-500">아직 내용이 없어요.</p>}
          </div>
        ) : (
          <textarea
            id="post-content"
            className="input min-h-40 resize-y leading-relaxed"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={LIMITS.content.max}
            placeholder={"예) $1+2+\\cdots+100$ 을 빠르게 계산하는 방법이 있을까요?"}
            required
          />
        )}
        <div className="mt-1 flex flex-wrap items-start justify-between gap-2 text-xs text-slate-500">
          <p>
            수식은 <code className="rounded bg-slate-100 px-1">$x^2+1$</code> 처럼 $ 사이에, 한 줄 수식은{" "}
            <code className="rounded bg-slate-100 px-1">$$\frac{"{1}{2}"}$$</code> 처럼 써요. 링크는 올릴 수 없어요.
          </p>
          <span className="tabular-nums">
            {content.length}/{LIMITS.content.max}
          </span>
        </div>
      </div>

      <Honeypot value={website} onChange={setWebsite} />

      {status === "error" && (
        <p role="alert" className="animate-wiggle rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700">
          {message}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">글은 1분에 1개까지 올릴 수 있어요. 부적절한 글은 선생님이 숨길 수 있어요.</p>
        <button type="submit" className="btn btn-primary py-3" disabled={status === "saving"}>
          {status === "saving" ? "올리는 중…" : "🚀 글 올리기"}
        </button>
      </div>
    </form>
  );
}
