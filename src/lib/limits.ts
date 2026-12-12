/**
 * 입력 길이 제한과 분류 목록 (브라우저·서버 모두 사용)
 * supabase/schema.sql의 check 제약조건과 같은 값이에요.
 */

export const LIMITS = {
  nickname: { min: 1, max: 12 },
  title: { min: 1, max: 100 },
  content: { min: 1, max: 1000 },
} as const;

export const POST_CATEGORIES = ["문제", "질문", "아이디어"] as const;
export type PostCategory = (typeof POST_CATEGORIES)[number];

export function isPostCategory(value: unknown): value is PostCategory {
  return typeof value === "string" && (POST_CATEGORIES as readonly string[]).includes(value);
}

export const CATEGORY_STYLE: Record<PostCategory, { emoji: string; badge: string }> = {
  문제: { emoji: "📝", badge: "bg-violet-100 text-violet-800 border-violet-300" },
  질문: { emoji: "❓", badge: "bg-sky-100 text-sky-800 border-sky-300" },
  아이디어: { emoji: "💡", badge: "bg-amber-100 text-amber-800 border-amber-300" },
};

/** 같은 사용자가 다시 저장하기까지 기다려야 하는 시간(초) */
export const RATE_LIMIT_SECONDS = {
  post: 60,
  score: 10,
} as const;

/** 브라우저에 보여 줄 일반 오류 문구 (DB·코드 정보는 절대 노출하지 않아요) */
export const GENERIC_ERROR_MESSAGE = "잠시 후 다시 시도해 주세요.";

/** 닉네임 저장용 localStorage 키 (기기 안에만 저장) */
export const NICKNAME_STORAGE_KEY = "infinity-math:nickname";
