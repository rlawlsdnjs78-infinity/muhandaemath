import type { NextConfig } from "next";

/**
 * [보안] 비밀 키가 NEXT_PUBLIC_ 변수에 들어가 있으면 빌드/실행을 멈춰요.
 * NEXT_PUBLIC_으로 시작하는 값은 브라우저로 그대로 전송되기 때문이에요.
 * (값 자체는 로그에 출력하지 않아요)
 */
function assertNoSecretsInPublicEnv() {
  for (const [name, value] of Object.entries(process.env)) {
    if (!name.startsWith("NEXT_PUBLIC_") || !value) continue;

    let isServiceRoleJwt = false;
    const parts = value.split(".");
    if (parts.length === 3) {
      try {
        const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
        isServiceRoleJwt = payload?.role === "service_role";
      } catch {
        isServiceRoleJwt = false;
      }
    }

    if (/SECRET|SERVICE_ROLE|PRIVATE/i.test(name) || value.startsWith("sb_secret_") || isServiceRoleJwt) {
      throw new Error(
        `[보안] ${name}에 비밀 키가 들어 있는 것 같아요. 비밀 키는 NEXT_PUBLIC_ 없이 SUPABASE_SECRET_KEY에만 넣어 주세요.`,
      );
    }
  }
}

assertNoSecretsInPublicEnv();

/** 모든 응답에 붙는 보안 헤더 (CSP는 요청마다 nonce가 달라서 src/proxy.ts에서 설정) */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  // "X-Powered-By: Next.js" 헤더를 숨겨 사용 기술 노출을 줄여요.
  poweredByHeader: false,
  reactStrictMode: true,
  // 참고: cacheComponents(부분 사전 렌더링)는 요청마다 nonce를 넣는 CSP와 함께 쓸 수 없어서 끄고,
  // 모든 페이지를 요청 시점에 렌더링해요.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // API는 JSON만 돌려주므로 아무것도 불러오지 못하게 막아요.
        source: "/api/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
