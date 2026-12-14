import { describe, expect, it } from "vitest";

import { GAMES, isValidScore } from "@/lib/games";
import {
  firstIssueMessage,
  isHoneypotFilled,
  postInputSchema,
  pyramidInputSchema,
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
  const base = { nickname: "수학왕" };

  it("정상 점수", () => {
    expect(scoreInputSchema.safeParse({ ...base, game: "prime_factor", score: 10 }).success).toBe(true);
  });

  it.each([
    ["prime_factor", 1, true],
    ["prime_factor", 60, true],
    ["prime_factor", 0, false],
    ["prime_factor", 61, false],
    ["prime_factor", 9999, false],
    ["prime_factor", -5, false],
  ] as const)("%s 점수 %d → %s", (game, score, ok) => {
    expect(scoreInputSchema.safeParse({ ...base, game, score }).success).toBe(ok);
  });

  it("온라인 대결·없어진 게임 점수는 브라우저에서 저장할 수 없어요", () => {
    for (const game of ["pyramid", "balance", "speed_quiz", "number_guess", "equation_fill", "tetris"]) {
      expect(scoreInputSchema.safeParse({ ...base, game, score: 5 }).success).toBe(false);
    }
  });

  it("소수·문자열 점수는 거부", () => {
    expect(scoreInputSchema.safeParse({ ...base, game: "prime_factor", score: 10.5 }).success).toBe(false);
    expect(scoreInputSchema.safeParse({ ...base, game: "prime_factor", score: "10" }).success).toBe(false);
  });

  it("온라인 대결(수식 피라미드·양팔 저울) 최고 점수는 5라운드 × 3점", () => {
    for (const game of ["pyramid", "balance"] as const) {
      expect(GAMES[game].maxScore).toBe(15);
      expect(isValidScore(game, 15)).toBe(true);
      expect(isValidScore(game, 16)).toBe(false);
    }
  });
});

describe("온라인 대결 요청 검사", () => {
  const token = "A".repeat(43);

  it("정상 요청", () => {
    expect(pyramidInputSchema.safeParse({ action: "create", nickname: "방장" }).success).toBe(true);
    expect(pyramidInputSchema.safeParse({ action: "join", code: "123 456", nickname: "친구" }).success).toBe(true);
    expect(pyramidInputSchema.safeParse({ action: "state", code: "123456", token }).success).toBe(true);
    expect(pyramidInputSchema.safeParse({ action: "answer", code: "123456", token, round: 1, answers: [12, 4, 5] }).success).toBe(true);
  });

  it("게임 종류: 양팔 저울·수식 피라미드만, 없으면 수식 피라미드(예전 화면)", () => {
    const balance = pyramidInputSchema.safeParse({ action: "create", game: "balance", nickname: "방장" });
    expect(balance.success && balance.data.action === "create" && balance.data.game).toBe("balance");
    const old = pyramidInputSchema.safeParse({ action: "join", code: "123456", nickname: "친구" });
    expect(old.success && old.data.action === "join" && old.data.game).toBe("pyramid");
    expect(pyramidInputSchema.safeParse({ action: "start", game: "balance", code: "123456", token }).success).toBe(true);
    expect(pyramidInputSchema.safeParse({ action: "create", game: "prime_factor", nickname: "방장" }).success).toBe(false);
    expect(pyramidInputSchema.safeParse({ action: "join", game: "tetris", code: "123456", nickname: "친구" }).success).toBe(false);
    expect(pyramidInputSchema.safeParse({ action: "answer", game: "balance", code: "123456", token, round: 1, answers: [7] }).success).toBe(false);
  });

  it("방 코드·토큰·답 형식이 틀리면 거부", () => {
    const bad = [
      { action: "join", code: "12345", nickname: "친구" },
      { action: "join", code: "abcdef", nickname: "친구" },
      { action: "state", code: "123456", token: "짧음" },
      { action: "answer", code: "123456", token, round: 1, answers: [] },
      { action: "answer", code: "123456", token, round: 1, answers: [1.5] },
      { action: "answer", code: "123456", token, round: 1, answers: [-1] },
      { action: "answer", code: "123456", token, round: 1, answers: Array(16).fill(1) },
      { action: "answer", code: "123456", token, round: 99, answers: [1] },
      { action: "delete_all", code: "123456", token },
      { action: "create", nickname: "방장", isHost: true },
      { action: "state", code: "123456", token, score: 15 },
    ];
    for (const body of bad) {
      expect(pyramidInputSchema.safeParse(body).success).toBe(false);
    }
  });

  it("닉네임 규칙은 글쓰기와 같아요", () => {
    expect(pyramidInputSchema.safeParse({ action: "create", nickname: "<script>" }).success).toBe(false);
    expect(pyramidInputSchema.safeParse({ action: "create", nickname: "가".repeat(13) }).success).toBe(false);
  });

  it("오류 문구는 한국어만", () => {
    const result = pyramidInputSchema.safeParse({ action: "join", code: "12", nickname: "친구" });
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssueMessage(result.error)).toBe("방 코드는 숫자 6자리예요.");
  });
});

describe("허니팟", () => {
  it("함정 칸이 채워지면 봇", () => {
    expect(isHoneypotFilled({ website: "http://spam" })).toBe(true);
    expect(isHoneypotFilled({ website: "" })).toBe(false);
    expect(isHoneypotFilled({})).toBe(false);
  });
});
