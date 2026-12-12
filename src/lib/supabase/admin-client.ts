import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * 서버 전용 쓰기 연결 (SUPABASE_SECRET_KEY 사용)
 *
 * - 'server-only' 덕분에 이 파일을 브라우저 코드에서 import하면 빌드가 실패해요.
 * - SUPABASE_SECRET_KEY에는 절대 NEXT_PUBLIC_ 이름을 붙이지 마세요.
 *   (붙이면 브라우저로 전송됩니다. next.config.ts에서 빌드 단계에 한 번 더 막아요.)
 * - 비밀 키는 RLS를 우회하므로, 이 연결은 입력 검사를 모두 통과한 뒤에만 사용해요.
 */

let cachedAdmin: SupabaseClient | undefined;

export function getAdminClient(): SupabaseClient {
  if (cachedAdmin) return cachedAdmin;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    // 오류 내용은 서버 로그에만 남고, 화면에는 일반 안내 문구만 보여요.
    throw new Error("Supabase 서버 환경변수가 설정되지 않았어요.");
  }

  cachedAdmin = createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return cachedAdmin;
}
