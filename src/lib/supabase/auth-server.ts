import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";

import { authCookieOptions, getSupabasePublicEnv, hasAuthCookie } from "./auth-config";

/**
 * 로그인 확인용 Supabase 연결 (서버 전용, 공개 키 + 로그인 쿠키)
 *
 * - 요청마다 새로 만들어요. (다른 학생의 로그인 정보와 섞이지 않게)
 * - 데이터 읽기·쓰기에는 쓰지 않고, 로그인·로그아웃·로그인 확인에만 써요.
 * - 서버 컴포넌트에서는 쿠키를 쓸 수 없어서 setAll이 실패할 수 있어요.
 *   그래도 괜찮은 이유: src/proxy.ts가 페이지 요청마다 먼저 로그인 쿠키를 새로 고쳐 둬요.
 */
export async function createAuthClient(options: { secure?: boolean } = {}) {
  const env = getSupabasePublicEnv();
  if (!env) throw new Error("Supabase 공개 환경변수가 설정되지 않았어요.");

  const cookieStore = await cookies();
  return createServerClient(env.url, env.key, {
    cookieOptions: authCookieOptions(options.secure ?? process.env.NODE_ENV === "production"),
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options: cookieOptions } of cookiesToSet) {
            cookieStore.set(name, value, cookieOptions);
          }
        } catch {
          /* 서버 컴포넌트에서 불린 경우: proxy.ts가 대신 쿠키를 새로 고쳐요. */
        }
      },
    },
  });
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 지금 로그인한 사용자의 계정 id. 로그인하지 않았으면 null.
 * 토큰의 서명을 확인한 뒤에만 믿어요(getClaims). 한 번의 요청 안에서는 결과를 재사용해요.
 */
export const getCurrentUserId = cache(async (): Promise<string | null> => {
  const cookieStore = await cookies();
  if (!hasAuthCookie(cookieStore.getAll().map((cookie) => cookie.name))) return null;

  try {
    const supabase = await createAuthClient();
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data?.claims) return null;
    const { sub, is_anonymous: isAnonymous } = data.claims as { sub?: unknown; is_anonymous?: unknown };
    if (isAnonymous === true) return null;
    return typeof sub === "string" && UUID_PATTERN.test(sub) ? sub : null;
  } catch {
    return null;
  }
});
