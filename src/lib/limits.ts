/**
 * 입력 길이 제한과 분류 목록 (브라우저·서버 모두 사용)
 * supabase/schema.sql의 check 제약조건과 같은 값이에요.
 */

export const LIMITS = {
  nickname: { min: 1, max: 12 },
  title: { min: 1, max: 100 },
  content: { min: 1, max: 1000 },
  // 공지 (선생님만 써요. 요청 크기 제한 16KB 안에 들어가도록 4000자)
  noticeTitle: { min: 1, max: 100 },
  noticeContent: { min: 1, max: 4000 },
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
  profile: 10, // 회원 닉네임 정하기·바꾸기
} as const;

/**
 * 수식 피라미드 방 만들기·들어가기 횟수 제한 (같은 IP 기준)
 * 학교에서는 반 전체가 같은 IP로 보일 수 있어서 '1번만'이 아니라 넉넉하게 허용해요.
 * 방 코드를 마구 넣어 보는 것(무작위 대입)도 이 제한으로 막아요.
 */
export const RATE_LIMIT_QUOTAS = {
  room: { windowSeconds: 600, maxCount: 30 }, // 10분에 방 30개
  join: { windowSeconds: 60, maxCount: 60 }, // 1분에 60번
} as const;

/** 브라우저에 보여 줄 일반 오류 문구 (DB·코드 정보는 절대 노출하지 않아요) */
export const GENERIC_ERROR_MESSAGE = "잠시 후 다시 시도해 주세요.";

/** 닉네임 저장용 localStorage 키 (기기 안에만 저장) */
export const NICKNAME_STORAGE_KEY = "infinity-math:nickname";
