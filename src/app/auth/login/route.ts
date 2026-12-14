import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/auth-paths";
import { isHttpsRequest } from "@/lib/supabase/auth-config";
import { createAuthClient } from "@/lib/supabase/auth-server";

/**
 * 구글 로그인 시작 (GET /auth/login?next=/돌아갈주소)
 *
 * Supabase가 만들어 준 구글 로그인 주소로 보내요.
 * 로그인 확인용 값(PKCE code verifier)은 httpOnly 쿠키에 담겨 /auth/callback에서 확인돼요.
 */
export async function GET(request: NextRequest) {
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const failed = () => {
    const url = new URL("/login", request.nextUrl.origin);
    url.searchParams.set("error", "unavailable");
    if (next !== "/") url.searchParams.set("next", next);
    return noStore(NextResponse.redirect(url, 303));
  };

  try {
    const callback = new URL("/auth/callback", request.nextUrl.origin);
    if (next !== "/") callback.searchParams.set("next", next);

    const supabase = await createAuthClient({ secure: isHttpsRequest(request) });
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callback.toString(),
        skipBrowserRedirect: true,
        // 공용 기기에서 다른 사람 계정으로 바로 들어가지 않도록 계정 고르기 화면을 보여 줘요.
        queryParams: { prompt: "select_account" },
      },
    });
    if (error || !data?.url) {
      console.error("[auth/login]", error?.code || error?.message || "no url");
      return failed();
    }
    return noStore(NextResponse.redirect(data.url, 303));
  } catch (error) {
    console.error("[auth/login]", error instanceof Error ? error.message : "unknown error");
    return failed();
  }
}

function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
