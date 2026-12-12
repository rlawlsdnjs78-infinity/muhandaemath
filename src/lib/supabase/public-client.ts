import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * 읽기 전용 Supabase 연결 (브라우저·서버 공용)
 *
 * - 공개해도 되는 publishable 키만 사용해요.
 * - 실제 권한은 데이터베이스의 RLS 정책이 결정해요. (방문자는 '읽기'만 가능)
 * - 코드에서도 실수로 쓰기를 하지 않도록, 클라이언트 자체는 내보내지 않고
 *   select(읽기)만 할 수 있는 함수(selectFrom)만 내보내요.
 *
 * 글/점수 저장은 반드시 서버의 Route Handler(src/app/api/...)를 거쳐요.
 */

export type PublicTable = "notices" | "game_scores" | "yorijori_posts";

let cachedClient: SupabaseClient | null | undefined;

function looksLikeSecretKey(key: string): boolean {
  if (key.startsWith("sb_secret_")) return true;
  // 예전 방식(JWT) 키라면 role이 service_role인지 확인
  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const payload = JSON.parse(atob(base64)) as { role?: unknown };
      return payload.role === "service_role";
    } catch {
      return false;
    }
  }
  return false;
}

function getReadOnlyClient(): SupabaseClient | null {
  if (cachedClient !== undefined) return cachedClient;

  // NEXT_PUBLIC_ 값은 빌드할 때 코드에 그대로 들어가므로 공개용 키만 넣어야 해요.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    cachedClient = null;
    return cachedClient;
  }

  if (looksLikeSecretKey(key)) {
    // 비밀 키가 공개 변수에 들어간 경우: 연결하지 않아요.
    console.error("[보안] NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY에는 publishable 키만 넣어야 해요.");
    cachedClient = null;
    return cachedClient;
  }

  cachedClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return cachedClient;
}

/**
 * 읽기(select) 전용 진입점.
 * 반환값은 필터·정렬만 가능한 쿼리이므로 insert/update/delete로 이어질 수 없어요.
 * 환경변수가 없으면 null을 돌려줘요.
 */
export function selectFrom(table: PublicTable, columns: string) {
  const client = getReadOnlyClient();
  if (!client) return null;
  return client.from(table).select(columns);
}
