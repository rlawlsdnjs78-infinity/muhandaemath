import { describe, expect, it } from "vitest";

import { loginHref, safeNextPath } from "@/lib/auth-paths";
import { authCookieOptions, hasAuthCookie, isHttpsRequest } from "@/lib/supabase/auth-config";
import { accountInputSchema, firstIssueMessage } from "@/lib/security/validation";

describe("로그인 뒤 돌아갈 주소 (열린 리디렉트 방지)", () => {
  it("이 사이트 안의 주소는 그대로", () => {
    expect(safeNextPath("/")).toBe("/");
    expect(safeNextPath("/yorijori")).toBe("/yorijori");
    expect(safeNextPath("/games?game=pyramid")).toBe("/games?game=pyramid");
    expect(safeNextPath("/yorijori?category=%EC%A7%88%EB%AC%B8&page=2#post-3")).toBe(
      "/yorijori?category=%EC%A7%88%EB%AC%B8&page=2#post-3",
    );
  });

  it("다른 사이트로 보내는 값은 모두 홈으로", () => {
    for (const value of [
      "https://evil.example",
      "//evil.example",
      "///evil.example",
      "/\\evil.example",
      "\\\\evil.example",
      "javascript:alert(1)",
      "evil.example",
      " /yorijori",
      "/\tevil",
      "/%0a//evil",
    ]) {
      const result = safeNextPath(value);
      expect(result.startsWith("/")).toBe(true);
      expect(result.startsWith("//")).toBe(false);
      expect(new URL(result, "https://infinity-math.test").origin).toBe("https://infinity-math.test");
    }
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
  });

  it("문자열이 아니거나 너무 길면 홈으로", () => {
    expect(safeNextPath(undefined)).toBe("/");
    expect(safeNextPath(["/yorijori"])).toBe("/");
    expect(safeNextPath("")).toBe("/");
    expect(safeNextPath(`/${"a".repeat(400)}`)).toBe("/");
  });

  it("로그인 처리 주소로는 돌아가지 않아요 (무한 반복 방지)", () => {
    expect(safeNextPath("/login")).toBe("/");
    expect(safeNextPath("/login?next=/x")).toBe("/");
    expect(safeNextPath("/auth/callback?code=1")).toBe("/");
    expect(safeNextPath("/auth/login")).toBe("/");
    expect(safeNextPath("/account")).toBe("/account");
  });

  it("로그인 화면 주소 만들기", () => {
    expect(loginHref("/")).toBe("/login");
    expect(loginHref("/yorijori")).toBe("/login?next=%2Fyorijori");
    expect(loginHref("//evil.example")).toBe("/login");
  });
});

describe("로그인 쿠키", () => {
  it("Supabase 로그인 쿠키만 알아봐요", () => {
    expect(hasAuthCookie(["sb-abcd-auth-token"])).toBe(true);
    expect(hasAuthCookie(["sb-abcd-auth-token.0", "sb-abcd-auth-token.1"])).toBe(true);
    expect(hasAuthCookie(["theme", "infinity-math:nickname"])).toBe(false);
    expect(hasAuthCookie([])).toBe(false);
  });

  it("로그인 쿠키는 자바스크립트로 읽을 수 없고(httpOnly) 다른 사이트 POST에 붙지 않아요(lax)", () => {
    expect(authCookieOptions(true)).toMatchObject({ httpOnly: true, sameSite: "lax", secure: true, path: "/" });
    expect(authCookieOptions(false).secure).toBe(false);
  });

  it("https 요청 알아보기", () => {
    expect(isHttpsRequest(new Request("https://a.test/x"))).toBe(true);
    expect(isHttpsRequest(new Request("http://a.test/x"))).toBe(false);
    expect(isHttpsRequest(new Request("http://a.test/x", { headers: { "x-forwarded-proto": "https" } }))).toBe(true);
  });
});

describe("내 계정 요청 검사", () => {
  it("회원가입은 닉네임과 동의 체크(true)가 모두 있어야 해요", () => {
    expect(accountInputSchema.safeParse({ action: "signup", nickname: "수학왕", agree: true }).success).toBe(true);
    expect(accountInputSchema.safeParse({ action: "signup", nickname: "수학왕", agree: false }).success).toBe(false);
    expect(accountInputSchema.safeParse({ action: "signup", nickname: "수학왕" }).success).toBe(false);
    expect(accountInputSchema.safeParse({ action: "signup", agree: true }).success).toBe(false);
    expect(accountInputSchema.safeParse({ action: "signup", nickname: "<script>", agree: true }).success).toBe(false);
  });

  it("닉네임 바꾸기", () => {
    const result = accountInputSchema.safeParse({ action: "nickname", nickname: "  수학왕 " });
    expect(result.success).toBe(true);
    if (result.success && result.data.action === "nickname") expect(result.data.nickname).toBe("수학왕");
    expect(accountInputSchema.safeParse({ action: "nickname", nickname: "수학왕" }).success).toBe(true);
  });

  it("닉네임 규칙은 글쓰기와 같아요", () => {
    expect(accountInputSchema.safeParse({ action: "nickname", nickname: "가".repeat(13) }).success).toBe(false);
    expect(accountInputSchema.safeParse({ action: "nickname", nickname: "<script>" }).success).toBe(false);
    expect(accountInputSchema.safeParse({ action: "nickname", nickname: "   " }).success).toBe(false);
  });

  it("동의 값은 true만, 닉네임 바꾸기에는 동의 항목이 없어요", () => {
    expect(accountInputSchema.safeParse({ action: "signup", nickname: "수학왕", agree: "yes" }).success).toBe(false);
    expect(accountInputSchema.safeParse({ action: "nickname", nickname: "수학왕", agree: true }).success).toBe(false);
  });

  it("로그아웃·탈퇴는 다른 값을 받지 않아요", () => {
    expect(accountInputSchema.safeParse({ action: "logout" }).success).toBe(true);
    expect(accountInputSchema.safeParse({ action: "delete" }).success).toBe(true);
    const sneaky = accountInputSchema.safeParse({ action: "delete", userId: "00000000-0000-0000-0000-000000000000" });
    expect(sneaky.success).toBe(false);
    if (!sneaky.success) expect(firstIssueMessage(sneaky.error)).toContain("요청 형식");
  });

  it("모르는 동작은 거부", () => {
    expect(accountInputSchema.safeParse({ action: "admin" }).success).toBe(false);
    expect(accountInputSchema.safeParse({}).success).toBe(false);
  });
});
