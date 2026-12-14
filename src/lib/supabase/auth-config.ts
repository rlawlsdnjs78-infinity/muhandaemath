import type { CookieOptionsWithName } from "@supabase/ssr";

/**
 * 로그인(Supabase Auth) 공통 설정 — proxy.ts와 서버 코드가 함께 써요.
 * 비밀 키는 여기서 다루지 않아요. (공개 키로 로그인 쿠키만 확인·갱신해요)
 */

export function getSupabasePublicEnv(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return { url, key };
}

/**
 * 로그인 쿠키 설정
 * - httpOnly: 브라우저 자바스크립트가 로그인 토큰을 읽을 수 없어요. (로그인은 서버에서만 다뤄요)
 * - sameSite=lax: 다른 사이트에서 몰래 보낸 POST 요청에는 쿠키가 붙지 않아요.
 * - secure: https 접속이면 https로만 전송해요.
 */
export function authCookieOptions(secure: boolean): CookieOptionsWithName {
  return { path: "/", sameSite: "lax", httpOnly: true, secure };
}

/** 요청에 Supabase 로그인 쿠키(sb-…-auth-token…)가 있는지 확인해요. 없으면 Supabase에 물어볼 필요가 없어요. */
export function hasAuthCookie(cookieNames: Iterable<string>): boolean {
  for (const name of cookieNames) {
    if (name.startsWith("sb-") && name.includes("-auth-token")) return true;
  }
  return false;
}

/** https로 들어온 요청인지 (배포 환경의 프록시가 붙여 주는 x-forwarded-proto도 확인) */
export function isHttpsRequest(request: Request): boolean {
  try {
    if (new URL(request.url).protocol === "https:") return true;
  } catch {
    /* 주소를 못 읽으면 아래 헤더로 판단 */
  }
  return request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https";
}
