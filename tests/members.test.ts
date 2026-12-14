import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 회원 닉네임 확인(isNicknameReserved)
 * 실제 supabase-js에 가짜 응답(fetch)을 넣어, 데이터베이스 응답마다 어떻게 동작하는지 확인해요.
 */

type FakeResponse = { status: number; body: string };
const calls: { method: string; url: string }[] = [];
let nextResponse: FakeResponse = { status: 200, body: "[]" };

const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  calls.push({ method: init?.method ?? "GET", url });
  return new Response(nextResponse.body === "" ? null : nextResponse.body, {
    status: nextResponse.status,
    headers: { "Content-Type": "application/json" },
  });
});

vi.mock("@/lib/supabase/admin-client", () => {
  const client = createClient("https://example.supabase.co", "sb_secret_test_only", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: fakeFetch },
  });
  return { getAdminClient: () => client };
});
// 로그인 쿠키를 읽는 부분(next/headers)은 이 테스트와 관계없어서 빼요.
vi.mock("@/lib/supabase/auth-server", () => ({ getCurrentUserId: async () => null }));

const { isNicknameReserved } = await import("@/lib/members");

beforeEach(() => {
  calls.length = 0;
  fakeFetch.mockClear();
});

describe("회원 닉네임 확인", () => {
  it("회원이 쓰는 닉네임이면 true", async () => {
    nextResponse = { status: 200, body: '[{"id":"00000000-0000-4000-8000-000000000001"}]' };
    await expect(isNicknameReserved("수학왕")).resolves.toBe(true);
  });

  it("아무도 안 쓰는 닉네임이면 false", async () => {
    nextResponse = { status: 200, body: "[]" };
    await expect(isNicknameReserved("수학왕")).resolves.toBe(false);
  });

  it("대소문자 구분 없이 찾고, 개수만 세는 HEAD 요청은 쓰지 않음", async () => {
    nextResponse = { status: 200, body: "[]" };
    await isNicknameReserved("MathKing");
    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe("GET");
    const url = new URL(calls[0].url);
    expect(url.pathname).toBe("/rest/v1/profiles");
    expect(url.searchParams.get("nickname_key")).toBe("eq.mathking");
  });

  it("profiles 테이블이 없으면 통과시키지 않고 오류", async () => {
    nextResponse = {
      status: 404,
      body: '{"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table \'public.profiles\' in the schema cache"}',
    };
    await expect(isNicknameReserved("수학왕")).rejects.toThrow("PGRST205");
  });

  it("권한 오류도 통과시키지 않음", async () => {
    nextResponse = { status: 401, body: '{"code":"42501","message":"permission denied for table profiles"}' };
    await expect(isNicknameReserved("수학왕")).rejects.toThrow("42501");
  });
});
