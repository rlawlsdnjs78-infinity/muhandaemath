import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { NextRequest } from "next/server";

import { authCookieOptions, getSupabasePublicEnv, hasAuthCookie } from "./auth-config";

export type SessionRefresh = {
  cookies: { name: string; value: string; options: CookieOptions }[];
  headers: Record<string, string>;
};

/**
 * 페이지 요청마다 로그인 쿠키를 새로 고쳐요. (src/proxy.ts에서 사용)
 *
 * 로그인 토큰은 1시간쯤 지나면 만료돼서 새 토큰으로 바꿔야 해요.
 * 서버 컴포넌트는 쿠키를 쓸 수 없으므로, 페이지를 그리기 전에 여기서 미리 바꿔 둬요.
 * - 새 쿠키는 요청에도 넣어서(request.cookies) 이번 화면이 바로 새 토큰을 쓰게 해요.
 * - 응답에 붙일 쿠키와 '캐시 금지' 헤더를 돌려주면 proxy.ts가 응답에 붙여요.
 * - 로그인 쿠키가 없는 방문자는 Supabase에 묻지 않고 바로 넘어가요.
 */
export async function refreshSession(request: NextRequest, secure: boolean): Promise<SessionRefresh> {
  const result: SessionRefresh = { cookies: [], headers: {} };

  const env = getSupabasePublicEnv();
  if (!env || !hasAuthCookie(request.cookies.getAll().map((cookie) => cookie.name))) return result;

  const supabase = createServerClient(env.url, env.key, {
    cookieOptions: authCookieOptions(secure),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        result.cookies.push(...cookiesToSet);
        Object.assign(result.headers, headers);
      },
    },
  });

  try {
    // 토큰을 확인하고, 만료됐으면 새 토큰으로 바꿔요. (바뀐 쿠키는 위 setAll로 들어와요)
    await supabase.auth.getClaims();
  } catch {
    /* 네트워크 오류 등: 이번 요청은 그대로 진행하고, 화면에서는 로그인하지 않은 것처럼 보여요. */
  }
  return result;
}
