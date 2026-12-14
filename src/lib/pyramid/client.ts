import type { OnlineGameId } from "@/lib/games";
import { GENERIC_ERROR_MESSAGE } from "@/lib/limits";

/**
 * 온라인 대결(양팔 저울·수식 피라미드): 브라우저 쪽 도우미
 * - 서버(/api/pyramid)로 요청 보내기 (브라우저가 Supabase에 직접 쓰지 않아요)
 * - 지금 참가 중인 방(코드·토큰)을 게임마다 이 탭 안에만 기억하기
 *   (sessionStorage, 새로고침해도 이어서 할 수 있게)
 */

export type MatchResponse = {
  ok: boolean;
  /** 방이 없어졌거나 참가자가 아님 → 처음 화면으로 */
  gone: boolean;
  message: string;
  data: Record<string, unknown>;
};

export async function matchRequest(body: Record<string, unknown>): Promise<MatchResponse> {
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

export type MatchSession = { code: string; token: string };

/** 게임마다 따로 기억해요. (수식 피라미드는 예전과 같은 이름이라 배포 전 창도 이어서 할 수 있어요) */
type SessionStore = {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => string | null;
  set: (session: MatchSession | null) => void;
};

const stores = new Map<OnlineGameId, SessionStore>();

function createStore(key: string): SessionStore {
  const listeners = new Set<() => void>();
  let current: string | null | undefined;

  const load = (): string | null => {
    if (current === undefined) {
      try {
        current = window.sessionStorage.getItem(key);
      } catch {
        current = null;
      }
    }
    return current;
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: load,
    set(session) {
      current = session ? JSON.stringify(session) : null;
      try {
        if (current) window.sessionStorage.setItem(key, current);
        else window.sessionStorage.removeItem(key);
      } catch {
        /* 저장소를 못 쓰면 이 화면에서만 기억해요 */
      }
      listeners.forEach((listener) => listener());
    },
  };
}

/** useSyncExternalStore에 넘길 함수들이 매번 같도록 게임마다 하나씩만 만들어요. */
export function sessionStore(game: OnlineGameId): SessionStore {
  let store = stores.get(game);
  if (!store) {
    store = createStore(`infinity-math:${game}-session`);
    stores.set(game, store);
  }
  return store;
}

export function getServerSessionSnapshot(): string | null {
  return null;
}

export function parseSession(raw: string | null): MatchSession | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<MatchSession>;
    if (typeof value.code === "string" && /^\d{6}$/.test(value.code) && typeof value.token === "string" && /^[A-Za-z0-9_-]{43}$/.test(value.token)) {
      return { code: value.code, token: value.token };
    }
  } catch {
    /* 망가진 값은 무시 */
  }
  return null;
}
