import { describe, expect, it } from "vitest";

import {
  isBalanced,
  makeBalanceRound,
  MAX_BALANCE_ANSWER,
  panTotal,
  scaleEquation,
  unknownCount,
  type BalanceRound,
} from "@/lib/balance/puzzle";

/** 매번 같은 결과가 나오는 난수 (시험용) */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function roundsFor(round: number, count = 400): BalanceRound[] {
  return Array.from({ length: count }, (_, index) => makeBalanceRound(round, seeded(round * 10_000 + index)));
}

describe("양팔 저울 문제 만들기", () => {
  it("1~4라운드는 저울 1개로 ■ 하나, 5라운드는 저울 2개로 ■와 ●", () => {
    for (const round of [1, 2, 3, 4]) {
      for (const puzzle of roundsFor(round, 50)) {
        expect(puzzle.scales).toHaveLength(1);
        expect(puzzle.solution).toHaveLength(1);
        expect(unknownCount(puzzle.scales)).toBe(1);
      }
    }
    for (const puzzle of roundsFor(5, 50)) {
      expect(puzzle.scales).toHaveLength(2);
      expect(puzzle.solution).toHaveLength(2);
      expect(unknownCount(puzzle.scales)).toBe(2);
    }
  });

  it("모든 저울은 정답 무게로 평형이에요", () => {
    for (const round of [1, 2, 3, 4, 5]) {
      for (const puzzle of roundsFor(round)) {
        for (const scale of puzzle.scales) {
          expect(isBalanced(scale, puzzle.solution)).toBe(true);
        }
      }
    }
  });

  it("정답은 1~20의 자연수, 추는 0 이상의 정수, 빈 접시는 없어요", () => {
    for (const round of [1, 2, 3, 4, 5]) {
      for (const puzzle of roundsFor(round)) {
        for (const value of puzzle.solution) {
          expect(Number.isInteger(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(1);
          expect(value).toBeLessThanOrEqual(MAX_BALANCE_ANSWER);
        }
        for (const scale of puzzle.scales) {
          for (const pan of [scale.left, scale.right]) {
            expect(Number.isInteger(pan.weight) && pan.weight >= 0).toBe(true);
            expect(pan.counts.every((count) => Number.isInteger(count) && count >= 0)).toBe(true);
            expect(panTotal(pan, puzzle.solution)).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("답이 하나로 정해져요", () => {
    for (const round of [1, 2, 3, 4]) {
      for (const puzzle of roundsFor(round)) {
        // 양쪽 ■ 개수가 달라야 ■ 무게가 하나로 정해져요.
        const { coefficients, constant } = scaleEquation(puzzle.scales[0]);
        expect(coefficients[0]).not.toBe(0);
        expect(constant / coefficients[0]).toBe(puzzle.solution[0]);
      }
    }
    for (const puzzle of roundsFor(5)) {
      // 두 저울의 식이 서로 달라야(행렬식 ≠ 0) ■·●가 하나로 정해져요.
      const [first, second] = puzzle.scales.map(scaleEquation);
      const det = first.coefficients[0] * second.coefficients[1] - first.coefficients[1] * second.coefficients[0];
      expect(det).not.toBe(0);
      const x = (first.constant * second.coefficients[1] - first.coefficients[1] * second.constant) / det;
      const y = (first.coefficients[0] * second.constant - first.constant * second.coefficients[0]) / det;
      expect([x, y]).toEqual(puzzle.solution);
    }
  });

  it("라운드가 오를수록 어려워져요: 3라운드부터는 양쪽 접시에 모두 ■가 있어요", () => {
    for (const round of [1, 2]) {
      for (const puzzle of roundsFor(round, 100)) {
        const [scale] = puzzle.scales;
        expect(Math.min(scale.left.counts[0], scale.right.counts[0])).toBe(0);
      }
    }
    for (const round of [3, 4]) {
      for (const puzzle of roundsFor(round, 100)) {
        const [scale] = puzzle.scales;
        expect(Math.min(scale.left.counts[0], scale.right.counts[0])).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("5라운드의 ■와 ●는 서로 다른 무게예요", () => {
    for (const puzzle of roundsFor(5)) {
      expect(puzzle.solution[0]).not.toBe(puzzle.solution[1]);
    }
  });
});
