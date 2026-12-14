/**
 * 로그인 뒤에 돌아갈 주소(next)를 안전하게 고르는 함수 (브라우저·서버 공용)
 *
 * - 이 사이트 안의 주소(/로 시작)만 받아요. "//다른사이트.com", "https://…" 같은 값은 "/"로 바꿔요.
 *   (로그인 화면을 이용해 학생을 다른 사이트로 보내는 '열린 리디렉트'를 막아요)
 * - 로그인 처리 주소(/auth/…)와 로그인 화면(/login)으로는 돌아가지 않아요. (무한 반복 방지)
 */

const MAX_NEXT_LENGTH = 300;
const BASE = "http://same-site.invalid";

export function safeNextPath(value: unknown): string {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_NEXT_LENGTH) return "/";
  // "/"로 시작해야 하고, "//"(다른 사이트)나 역슬래시·제어 문자는 받지 않아요.
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return "/";

  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return "/";
  }
  if (url.origin !== BASE) return "/";

  const path = url.pathname;
  if (path === "/login" || path.startsWith("/login/") || path === "/auth" || path.startsWith("/auth/")) return "/";
  return `${path}${url.search}${url.hash}`;
}

/** 로그인 화면 주소 (돌아갈 주소가 "/"면 붙이지 않아요) */
export function loginHref(next: string): string {
  const safe = safeNextPath(next);
  return safe === "/" ? "/login" : `/login?next=${encodeURIComponent(safe)}`;
}
