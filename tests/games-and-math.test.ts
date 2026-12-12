import { describe, expect, it } from "vitest";

import { appendFactorKey } from "@/components/games/FactorPad";
import {
  checkFactorization,
  factorHint,
  formatFactorization,
  hasFinalConsonant,
  isPrime,
  makeFactorQuestion,
  parseFactorInput,
  primeFactorLevel,
} from "@/lib/games/prime-factor";
import { excerptSegments, splitMath } from "@/lib/math-segments";
import {
  blankIndices,
  buildSolution,
  cellCount,
  cellIndex,
  makePyramidRound,
  rowsFromCellCount,
  solveStepByStep,
} from "@/lib/pyramid/puzzle";
import { getClientIp, hashIp } from "@/lib/security/ip-hash";

describe("스피드 소인수분해: 문제", () => {
  it("모든 단계에서 정답은 소수들의 곱이고 범위 안", () => {
    const maxN = [50, 200, 1000, 5000];
    for (const level of [1, 2, 3, 4]) {
      for (let i = 0; i < 500; i += 1) {
        const q = makeFactorQuestion(level);
        expect(q.factors.length).toBeGreaterThanOrEqual(2);
        expect(q.factors.every(isPrime)).toBe(true);
        expect(q.factors.reduce((a, b) => a * b, 1)).toBe(q.n);
        expect(q.n).toBeLessThanOrEqual(maxN[level - 1]);
        expect([...q.factors].sort((a, b) => a - b)).toEqual(q.factors);
      }
    }
  });

  it("바로 앞 문제와 같은 수는 피해요", () => {
    for (let i = 0; i < 300; i += 1) {
      const first = makeFactorQuestion(1);
      expect(makeFactorQuestion(1, first.n).n).not.toBe(first.n);
    }
  });

  it("맞힌 개수에 따라 단계가 올라가요", () => {
    expect([0, 3, 4, 9, 10, 17, 18, 60].map(primeFactorLevel)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe("스피드 소인수분해: 답 확인", () => {
  it("여러 가지 쓰는 법을 모두 받아요", () => {
    for (const text of ["2×2×2×3×3×5", "2^3×3^2×5", "5×3×2^3×3", "2*2*2*3*3*5", "2x2x2x3x3x5", " 2 × 2^2 × 3^2 × 5 "]) {
      expect(checkFactorization(360, text)).toEqual({ ok: true });
    }
  });

  it("틀린 이유를 알려 줘요", () => {
    expect(checkFactorization(12, "4×3")).toEqual({ ok: false, reason: "not_prime", value: 4 });
    expect(checkFactorization(12, "1×2×2×3")).toEqual({ ok: false, reason: "not_prime", value: 1 });
    expect(checkFactorization(12, "2×3")).toEqual({ ok: false, reason: "product", product: 6 });
    expect(checkFactorization(12, "12")).toEqual({ ok: false, reason: "not_prime", value: 12 });
    expect(checkFactorization(12, "2××3").ok).toBe(false);
    expect(checkFactorization(12, "2^×3")).toEqual({ ok: false, reason: "format" });
    expect(checkFactorization(12, "")).toEqual({ ok: false, reason: "format" });
    expect(checkFactorization(12, "2^0×3")).toEqual({ ok: false, reason: "format" });
    expect(factorHint(12, checkFactorization(12, "2×3"))).toBe("곱하면 6이에요. 12가 되어야 해요.");
    expect(factorHint(15, checkFactorization(15, "2×3×3×3×3"))).toBe("곱하면 162예요. 15가 되어야 해요.");
    expect(factorHint(30, checkFactorization(30, "6×5"))).toBe("6은 소수가 아니에요. 더 나눠 볼까요?");
    expect(factorHint(36, checkFactorization(36, "4×9"))).toBe("4는 소수가 아니에요. 더 나눠 볼까요?");
  });

  it("엄청 큰 수나 지수도 안전하게 거부", () => {
    // 곱이 너무 커지면 계산을 멈춰요.
    expect(checkFactorization(12, "19^12×19^12×19^12")).toEqual({ ok: false, reason: "product", product: null });
    // 소수가 40개를 넘으면 형식 오류
    expect(checkFactorization(12, "2^30×2^30")).toEqual({ ok: false, reason: "format" });
    expect(parseFactorInput("2^99")).toBeNull();
    expect(parseFactorInput("12345678")).toBeNull();
    expect(parseFactorInput("<script>")).toBeNull();
  });

  it("숫자 뒤 조사 (받침 있는 수: 0·1·3·6·7·8)", () => {
    expect([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 100].map(hasFinalConsonant)).toEqual([
      true, true, false, true, false, false, true, true, true, false, true,
    ]);
  });

  it("정답을 지수로 보기 좋게 보여 줘요", () => {
    expect(formatFactorization([2, 2, 2, 3, 3, 5])).toBe("2³ × 3² × 5");
    expect(formatFactorization([7])).toBe("7");
  });

  it("키패드: 잘못된 순서의 기호는 막아요", () => {
    let value = "";
    for (const key of ["×", "^", "0", "0", "2", "^", "^", "3", "×", "×", "5"]) value = appendFactorKey(value, key);
    expect(value).toBe("2^3×5");
    expect(appendFactorKey("2^3", "^")).toBe("2^3");
    expect(appendFactorKey("2×", "×")).toBe("2×");
  });
});

describe("수식 피라미드: 문제", () => {
  it("칸 번호와 줄 수", () => {
    expect([3, 4, 5].map(cellCount)).toEqual([6, 10, 15]);
    expect(cellIndex(2, 1)).toBe(4);
    expect(rowsFromCellCount(10)).toBe(4);
    expect(rowsFromCellCount(7)).toBeNull();
  });

  it("맨 아래 줄로 피라미드를 채워요 (위 칸 = 아래 두 칸의 합)", () => {
    expect(buildSolution([4, 5, 7])).toEqual([21, 9, 12, 4, 5, 7]);
  });

  it("모든 라운드 문제는 차례로 풀 수 있고, 답이 하나뿐이에요", () => {
    for (let round = 1; round <= 5; round += 1) {
      for (let i = 0; i < 300; i += 1) {
        const q = makePyramidRound(round);
        expect(q.cells).toHaveLength(cellCount(q.rows));
        expect(q.cells.filter((value) => value !== null)).toHaveLength(q.rows);
        expect(solveStepByStep(q.rows, q.cells)).toEqual(q.solution);
        expect(q.solution.every((value) => Number.isInteger(value) && value >= 1 && value <= 99999)).toBe(true);
        expect(blankIndices(q.cells).length).toBe(cellCount(q.rows) - q.rows);
        // 위 칸 = 아래 두 칸의 합
        for (let row = 0; row < q.rows - 1; row += 1) {
          for (let col = 0; col <= row; col += 1) {
            expect(q.solution[cellIndex(row, col)]).toBe(
              q.solution[cellIndex(row + 1, col)] + q.solution[cellIndex(row + 1, col + 1)],
            );
          }
        }
      }
    }
  });

  it("라운드가 오를수록 피라미드가 커져요", () => {
    expect([1, 2, 3, 4, 5].map((round) => makePyramidRound(round).rows)).toEqual([3, 3, 4, 4, 5]);
  });

  it("막히는 문제는 풀 수 없다고 알려 줘요", () => {
    // 꼭대기와 그 아래 한 칸만으로는 맨 아래를 정할 수 없어요.
    expect(solveStepByStep(3, [21, 9, null, null, null, null])).toBeNull();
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
