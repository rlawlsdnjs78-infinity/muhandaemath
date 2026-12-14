import { GENERIC_ERROR_MESSAGE } from "./limits";

export type ApiResult = { ok: boolean; message: string; nickname?: string; id?: number };

/**
 * 브라우저 → Next.js 서버(Route Handler)로 저장 요청을 보내요.
 * (브라우저가 Supabase에 직접 저장하는 일은 없어요.)
 */
export async function postJson(url: "/api/posts" | "/api/scores" | "/api/account" | "/api/notices", body: unknown): Promise<ApiResult> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    });
    const data: unknown = await response.json().catch(() => null);
    const message =
      data && typeof data === "object" && typeof (data as { message?: unknown }).message === "string"
        ? (data as { message: string }).message
        : GENERIC_ERROR_MESSAGE;
    const nickname = (data as { nickname?: unknown } | null)?.nickname;
    return {
      ok: response.ok && (data as { ok?: unknown } | null)?.ok === true,
      message,
      ...(typeof nickname === "string" ? { nickname } : {}),
      ...(typeof (data as { id?: unknown } | null)?.id === "number" ? { id: (data as { id: number }).id } : {}),
    };
  } catch {
    return { ok: false, message: GENERIC_ERROR_MESSAGE };
  }
}
