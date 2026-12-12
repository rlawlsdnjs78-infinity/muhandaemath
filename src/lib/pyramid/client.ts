import { GENERIC_ERROR_MESSAGE } from "@/lib/limits";

/**
 * 수식 피라미드: 브라우저 쪽 도우미
 * - 서버(/api/pyramid)로 요청 보내기 (브라우저가 Supabase에 직접 쓰지 않아요)
 * - 지금 참가 중인 방(코드·토큰)을 이 탭 안에만 기억하기 (sessionStorage, 새로고침해도 이어서 할 수 있게)
 */

export type PyramidResponse = {
  ok: boolean;
  /** 방이 없어졌거나 참가자가 아님 → 처음 화면으로 */
  gone: boolean;
  message: string;
  data: Record<string, unknown>;
};

export async function pyramidRequest(body: Record<string, unknown>): Promise<PyramidResponse> {
  try {
    const response = await fetch("/api/pyramid", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    });
    const data: unknown = await response.json().catch(() => null);
    const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    return {
      ok: response.ok && record.ok === true,
      gone: record.gone === true,
      message: typeof record.message === "string" ? record.message : GENERIC_ERROR_MESSAGE,
      data: record,
    };
  } catch {
    return { ok: false, gone: false, message: GENERIC_ERROR_MESSAGE, data: {} };
  }
}

export type PyramidSession = { code: string; token: string };

const SESSION_KEY = "infinity-math:pyramid-session";
const listeners = new Set<() => void>();
let current: string | null | undefined;

function load(): string | null {
  if (current === undefined) {
    try {
      current = window.sessionStorage.getItem(SESSION_KEY);
    } catch {
      current = null;
    }
  }
  return current;
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSessionSnapshot(): string | null {
  return load();
}

export function getServerSessionSnapshot(): string | null {
  return null;
}

export function parseSession(raw: string | null): PyramidSession | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PyramidSession>;
    if (typeof value.code === "string" && /^\d{6}$/.test(value.code) && typeof value.token === "string" && /^[A-Za-z0-9_-]{43}$/.test(value.token)) {
      return { code: value.code, token: value.token };
    }
  } catch {
    /* 망가진 값은 무시 */
  }
  return null;
}

export function setSession(session: PyramidSession | null): void {
  current = session ? JSON.stringify(session) : null;
  try {
    if (current) window.sessionStorage.setItem(SESSION_KEY, current);
    else window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* 저장소를 못 쓰면 이 화면에서만 기억해요 */
  }
  listeners.forEach((listener) => listener());
}
