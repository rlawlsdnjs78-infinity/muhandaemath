import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/auth-paths";
import { getAdminClient } from "@/lib/supabase/admin-client";
import { isHttpsRequest } from "@/lib/supabase/auth-config";
import { createAuthClient } from "@/lib/supabase/auth-server";

/**
 * 구글 로그인 마무리 (GET /auth/callback?code=…&next=…)
 *
 * 1) 구글·Supabase가 돌려준 일회용 code를 로그인 쿠키로 바꿔요. (PKCE 확인 포함)
 * 2) 처음 온 학생(닉네임 없음)은 내 계정 화면으로 보내 안내 동의를 받아요. (회원가입 마무리, 닉네임은 이메일 아이디로 자동)
 * 3) 이미 회원이면 원래 보던 화면(next)으로 돌려보내요. (이 사이트 안의 주소만)
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get("next"));
  const go = (path: string, query: Record<string, string> = {}) => {
    const url = new URL(path, request.nextUrl.origin);
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    const response = NextResponse.redirect(url, 303);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };
  const backToLogin = (reason: "cancelled" | "failed") =>
    go("/login", next === "/" ? { error: reason } : { error: reason, next });

  const code = params.get("code");
  if (!code || code.length > 512) return backToLogin(params.has("error") ? "cancelled" : "failed");

  try {
    const supabase = await createAuthClient({ secure: isHttpsRequest(request) });
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      console.error("[auth/callback]", error?.code || error?.message || "no user");
      return backToLogin("failed");
    }

    // 닉네임을 정했는지 확인 (회원 테이블은 서버만 읽을 수 있어요)
    let hasProfile = false;
    try {
      const { data: profile, error: profileError } = await getAdminClient()
        .from("profiles")
        .select("id")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profileError) throw new Error(profileError.code || profileError.message);
      hasProfile = Boolean(profile);
    } catch (profileError) {
      console.error("[auth/callback] profiles", profileError instanceof Error ? profileError.message : "unknown");
    }

    return hasProfile ? go(next) : go("/account", next === "/" ? {} : { next });
  } catch (error) {
    console.error("[auth/callback]", error instanceof Error ? error.message : "unknown error");
    return backToLogin("failed");
  }
}
