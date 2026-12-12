import { describe, expect, it } from "vitest";

import {
  containsBannedWord,
  containsLink,
  containsPersonalInfo,
  moderate,
} from "@/lib/security/moderation";

describe("비속어 검사", () => {
  it.each([
    "시발",
    "아 씨발 뭐야",
    "시 발",
    "시1발",
    "시.발",
    "ㅅㅂ",
    "ㅅ ㅂ",
    "ㅅㅣ발",
    "개 새끼",
    "병신같은 문제",
    "this is shit",
    "SH1T",
    "f u c k",
    "ｆｕｃｋ",
    "시​발",
  ])("막아요: %s", (text) => {
    expect(containsBannedWord(text)).toBe(true);
  });

  it.each([
    "시발점에서 출발해요",
    "확인하시 발표해 주세요",
    "1부터 100까지 더하면?",
    "$x^2 + 1 = 0$ 의 해는?",
    "class 에서 pass 했어요",
    "60진법(sexagesimal)은 바빌로니아에서 썼어요",
    "보지 말고 풀어 보세요",
    "새로운 아이디어",
    "Dickson의 보조정리",
  ])("통과해요: %s", (text) => {
    expect(containsBannedWord(text)).toBe(false);
  });
});

describe("링크 검사", () => {
  it.each([
    "http://example.com",
    "https://evil.kr/a",
    "www.naver.com",
    "h t t p : / /",
    "naver . com",
    "bit.ly/abc",
    "ｈｔｔｐｓ：／／ｘ",
    "ftp://files",
  ])("막아요: %s", (text) => {
    expect(containsLink(text)).toBe(true);
  });

  it.each(["3.14는 원주율", "x.y 좌표", "I want to. Be happy", "a.b = c"])("통과해요: %s", (text) => {
    expect(containsLink(text)).toBe(false);
  });
});

describe("개인정보 검사", () => {
  it.each(["010-1234-5678", "01012345678", "010 1234 5678", "02-123-4567", "me@test.com", "990101-1234567"])(
    "막아요: %s",
    (text) => {
      expect(containsPersonalInfo(text)).toBe(true);
    },
  );

  it.each(["1+1=2", "2024년 12월 12일", "답은 1234567 입니다"])("통과해요: %s", (text) => {
    expect(containsPersonalInfo(text)).toBe(false);
  });
});

describe("종합 검사 문구", () => {
  it("어떤 칸에 문제가 있는지만 알려 줘요 (단어는 알려 주지 않음)", () => {
    const message = moderate([
      { label: "닉네임", value: "수학왕" },
      { label: "내용", value: "씨발" },
    ]);
    expect(message).toContain("내용");
    expect(message).not.toContain("씨발");
  });

  it("문제가 없으면 null", () => {
    expect(moderate([{ label: "제목", value: "피타고라스 정리 질문" }])).toBeNull();
  });
});
