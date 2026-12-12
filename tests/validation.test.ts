import { describe, expect, it } from "vitest";

import { isValidScore, numberGuessScore } from "@/lib/games";
import {
  firstIssueMessage,
  isHoneypotFilled,
  postInputSchema,
  scoreInputSchema,
} from "@/lib/security/validation";

const validPost = { nickname: "수학왕", category: "질문", title: "질문 있어요", content: "$x^2$ 은 뭔가요?" };

describe("글 입력 검사", () => {
  it("올바른 글은 통과하고 앞뒤 공백을 지워요", () => {
    const result = postInputSchema.safeParse({ ...validPost, nickname: "  수학왕  ", title: "\t질문 있어요 " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.nickname).toBe("수학왕");
      expect(result.data.title).toBe("질문 있어요");
    }
  });

  it("닉네임 1~12자", () => {
    expect(postInputSchema.safeParse({ ...validPost, nickname: "   " }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...validPost, nickname: "가".repeat(12) }).success).toBe(true);
    expect(postInputSchema.safeParse({ ...validPost, nickname: "가".repeat(13) }).success).toBe(false);
  });

  it("제목 1~100자, 내용 1~1000자", () => {
    expect(postInputSchema.safeParse({ ...validPost, title: "a".repeat(100) }).success).toBe(true);
    expect(postInputSchema.safeParse({ ...validPost, title: "a".repeat(101) }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...validPost, content: "a".repeat(1000) }).success).toBe(true);
    expect(postInputSchema.safeParse({ ...validPost, content: "a".repeat(1001) }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...validPost, content: " \n " }).success).toBe(false);
  });

  it("분류는 문제/질문/아이디어만", () => {
    expect(postInputSchema.safeParse({ ...validPost, category: "아이디어" }).success).toBe(true);
    expect(postInputSchema.safeParse({ ...validPost, category: "공지" }).success).toBe(false);
  });

  it("정해진 항목 외의 값(teacher_comment, is_hidden)은 거부", () => {
    expect(postInputSchema.safeParse({ ...validPost, teacher_comment: "가짜 코멘트" }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...validPost, is_hidden: false }).success).toBe(false);
  });

  it("닉네임에 HTML/특수문자는 거부", () => {
    expect(postInputSchema.safeParse({ ...validPost, nickname: "<script>" }).success).toBe(false);
  });

  it("보이지 않는 문자와 방향 제어 문자를 지워요", () => {
    const result = postInputSchema.safeParse({ ...validPost, title: "abc‮def​" });
    expect(result.success && result.data.title).toBe("abcdef");
  });

  it("오류 문구는 한국어 안내만", () => {
    const result = postInputSchema.safeParse({ ...validPost, title: "" });
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssueMessage(result.error)).toBe("제목을 입력해 주세요.");
  });
});

describe("점수 입력 검사", () => {
  const base = { nickname: "계산왕", website: "" };

  it("게임 종류는 3개만", () => {
    expect(scoreInputSchema.safeParse({ ...base, game: "speed_quiz", score: 10 }).success).toBe(true);
    expect(scoreInputSchema.safeParse({ ...base, game: "chess", score: 10 }).success).toBe(false);
  });

  it.each([
    ["speed_quiz", 1, true],
    ["speed_quiz", 100, true],
    ["speed_quiz", 0, false],
    ["speed_quiz", 101, false],
    ["speed_quiz", 9999, false],
    ["number_guess", 100, true],
    ["number_guess", 10, true],
    ["number_guess", 55, false],
    ["number_guess", 110, false],
    ["equation_fill", 200, true],
    ["equation_fill", 201, false],
    ["equation_fill", -5, false],
  ] as const)("%s 점수 %d → %s", (game, score, ok) => {
    expect(scoreInputSchema.safeParse({ ...base, game, score }).success).toBe(ok);
  });

  it("소수·문자열 점수는 거부", () => {
    expect(scoreInputSchema.safeParse({ ...base, game: "speed_quiz", score: 10.5 }).success).toBe(false);
    expect(scoreInputSchema.safeParse({ ...base, game: "speed_quiz", score: "10" }).success).toBe(false);
  });

  it("숫자 맞히기 점수 계산과 검사가 맞아요", () => {
    for (let attempts = 1; attempts <= 20; attempts += 1) {
      expect(isValidScore("number_guess", numberGuessScore(attempts))).toBe(true);
    }
  });
});

describe("허니팟", () => {
  it("함정 칸이 채워지면 봇", () => {
    expect(isHoneypotFilled({ website: "http://spam" })).toBe(true);
    expect(isHoneypotFilled({ website: "" })).toBe(false);
    expect(isHoneypotFilled({})).toBe(false);
  });
});
