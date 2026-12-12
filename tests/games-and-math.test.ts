import { describe, expect, it } from "vitest";

import { evaluate, makeEquationQuestion, OPS, type Token } from "@/lib/games/equation";
import { makeSpeedQuestion } from "@/lib/games/speed-quiz";
import { excerptSegments, splitMath } from "@/lib/math-segments";
import { getClientIp, hashIp } from "@/lib/security/ip-hash";

describe("등식 완성 문제", () => {
  it("모든 단계에서 정답이 보기 중 정확히 하나", () => {
    for (const score of [0, 6, 13, 30]) {
      for (let i = 0; i < 400; i += 1) {
        const q = makeEquationQuestion(score);
        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices).size).toBe(4);
        const correct = q.choices.filter((choice) => {
          const trial = q.tokens.map((token, index): Token => {
            if (index !== q.blankIndex) return token;
            return q.blankKind === "op"
              ? { kind: "op", value: choice as (typeof OPS)[number] }
              : { kind: "num", value: Number(choice) };
          });
          const value = evaluate(trial);
          return value !== null && Math.abs(value.value - q.result) < 1e-9;
        });
        expect(correct).toEqual([q.answer]);
        expect(Number.isInteger(q.result)).toBe(true);
        expect(q.result).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("곱셈·나눗셈 먼저 계산", () => {
    const tokens: Token[] = [
      { kind: "num", value: 3 },
      { kind: "op", value: "+" },
      { kind: "num", value: 4 },
      { kind: "op", value: "×" },
      { kind: "num", value: 2 },
    ];
    expect(evaluate(tokens)?.value).toBe(11);
  });
});

describe("스피드 퀴즈 문제", () => {
  it("답은 항상 0 이상의 정수", () => {
    for (const level of [1, 2, 3]) {
      for (let i = 0; i < 500; i += 1) {
        const q = makeSpeedQuestion(level);
        expect(Number.isInteger(q.answer)).toBe(true);
        expect(q.answer).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe("수식 나누기", () => {
  it("문장 속 수식과 한 줄 수식", () => {
    expect(splitMath("답은 $x^2+1$ 이고 $$\\frac12$$ 끝")).toEqual([
      { type: "text", value: "답은 " },
      { type: "inline", value: "x^2+1" },
      { type: "text", value: " 이고 " },
      { type: "display", value: "\\frac12" },
      { type: "text", value: " 끝" },
    ]);
  });

  it("\\$ 는 진짜 달러 기호", () => {
    expect(splitMath("가격 \\$5")).toEqual([{ type: "text", value: "가격 $5" }]);
  });

  it("돈 표시($5와 $10)는 수식으로 보지 않아요", () => {
    expect(splitMath("$5와 $10")).toEqual([{ type: "text", value: "$5와 $10" }]);
  });

  it("HTML은 그냥 글자로 남아요", () => {
    expect(splitMath("<img src=x onerror=alert(1)>")).toEqual([
      { type: "text", value: "<img src=x onerror=alert(1)>" },
    ]);
  });
});

describe("미리보기 카드용 글 자르기", () => {
  it("수식은 살리고, 줄바꿈은 한 칸으로, 한 줄 수식은 문장 속 수식으로", () => {
    expect(excerptSegments("  두 변은\n\n$a$, $b$ 이고\n$$c=\\sqrt{a^2+b^2}$$\n", 80)).toEqual([
      { type: "text", value: "두 변은 " },
      { type: "inline", value: "a" },
      { type: "text", value: ", " },
      { type: "inline", value: "b" },
      { type: "text", value: " 이고 " },
      { type: "inline", value: "c=\\sqrt{a^2+b^2}" },
    ]);
  });

  it("짧은 글은 그대로, 긴 글은 잘라서 … 붙이기", () => {
    expect(excerptSegments("안녕하세요", 10)).toEqual([{ type: "text", value: "안녕하세요" }]);
    expect(excerptSegments("가나다라마바사", 3)).toEqual([{ type: "text", value: "가나다…" }]);
  });

  it("수식 중간에서는 자르지 않아요", () => {
    expect(excerptSegments("답은 $x^2+y^2=1$ 이에요", 6)).toEqual([{ type: "text", value: "답은…" }]);
  });

  it("맨 앞 수식은 길어도 보여 줘요", () => {
    expect(excerptSegments("$x^2+y^2=1$ 이에요", 4)).toEqual([
      { type: "inline", value: "x^2+y^2=1" },
      { type: "text", value: "…" },
    ]);
  });

  it("이모지를 반으로 자르지 않아요", () => {
    expect(excerptSegments("😀😀😀", 2)).toEqual([{ type: "text", value: "😀😀…" }]);
  });

  it("HTML은 그냥 글자로 남아요", () => {
    expect(excerptSegments("<b>굵게</b>", 80)).toEqual([{ type: "text", value: "<b>굵게</b>" }]);
  });
});

describe("IP 해시", () => {
  it("원래 IP가 드러나지 않는 64자리 해시", () => {
    process.env.IP_HASH_SECRET = "test-secret-value-123456";
    const hash = hashIp("203.0.113.7");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain("203");
    expect(hashIp("203.0.113.7")).toBe(hash);
    expect(hashIp("203.0.113.8")).not.toBe(hash);
  });

  it("x-forwarded-for의 첫 번째 주소, IPv6는 /64로 묶어요", () => {
    expect(getClientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(getClientIp(new Headers({ "x-forwarded-for": "2001:db8:1:2:aaaa::1" }))).toBe(
      "2001:0db8:0001:0002::/64",
    );
    expect(getClientIp(new Headers({ "x-forwarded-for": "::ffff:198.51.100.3" }))).toBe("198.51.100.3");
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});
