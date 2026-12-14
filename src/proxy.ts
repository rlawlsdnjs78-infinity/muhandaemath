import { NextResponse, type NextRequest } from "next/server";

import { refreshSession } from "@/lib/supabase/proxy-session";

/**
 * 페이지 요청마다
 * 1) 로그인 쿠키를 새로 고치고 (로그인한 학생만, src/lib/supabase/proxy-session.ts)
 * 2) 새로운 nonce를 만들어 Content-Security-Policy(CSP)를 설정해요.
 * - Next.js가 이 nonce를 자기 스크립트에 자동으로 붙여 줘요.
 * - nonce가 없는 스크립트(예: 누군가 끼워 넣은 <script>)는 브라우저가 실행하지 않아요.
 * 나머지 보안 헤더(X-Frame-Options 등)는 next.config.ts에서 설정해요.
 */

function supabaseOrigin(): string {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    return url ? new URL(url).origin : "";
  } catch {
    return "";
  }
}

function buildCsp(nonce: string, options: { isDev: boolean; isHttps: boolean }): string {
  const { isDev, isHttps } = options;
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "img-src 'self' blob: data:",
    "font-src 'self' data:",
    // 브라우저는 읽기 전용 Supabase 연결(명예의 전당 새로고침)에만 접속해요.
    `connect-src 'self' ${supabaseOrigin()}${isDev ? " ws: wss:" : ""}`.trim(),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "worker-src 'self'",
    "manifest-src 'self'",
  ];
  if (isHttps) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https";

  // 먼저 로그인 쿠키를 새로 고쳐요. (바뀐 쿠키가 아래 requestHeaders에 들어가요)
  const session = await refreshSession(request, isHttps);

  const csp = buildCsp(nonce, { isDev, isHttps });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  for (const { name, value, options } of session.cookies) response.cookies.set(name, value, options);
  // 로그인 쿠키가 바뀐 응답은 캐시하지 않아요. (다른 사람에게 내 로그인 쿠키가 전달되지 않게)
  for (const [key, value] of Object.entries(session.headers)) response.headers.set(key, value);
  return response;
}

export const config = {
  matcher: [
    {
      // API, 정적 파일은 제외 (API의 보안 헤더는 next.config.ts에서 설정)
      // 미리 불러오기(prefetch) 요청도 포함해요. 그래야 그 요청에서도 로그인 쿠키가 먼저 새로 고쳐져요.
      source: "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)",
    },
  ],
};
