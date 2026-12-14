/**
 * 양팔 저울 (온라인 대결 문제)
 *
 *      [■ ■ ■  2]   [■  14]
 *      ─────┬─────────┬─────
 *           └────▲────┘          ■ ■ ■ + 2 = ■ + 14  →  ■ = 6
 *
 * - 저울은 언제나 평형이에요. (양쪽 접시의 무게가 같아요)
 * - 접시(pan)에는 무게를 모르는 물건(■ 상자, ● 공)과 무게를 아는 추(weight)가 올라가요.
 *   counts[0] = ■ 개수, counts[1] = ● 개수, weight = 추의 무게 (0이면 추 없음)
 * - 정답(solution)은 [■ 무게] 또는 [■ 무게, ● 무게]예요. 언제나 1~20의 자연수예요.
 * - 1~4라운드는 저울 1개로 ■ 하나를, 5라운드는 저울 2개로 ■와 ●를 함께 찾아요.
 *
 * 브라우저(화면 그리기)와 서버(문제 만들기) 모두 사용해요.
 */

export type BalancePan = { counts: number[]; weight: number };
export type BalanceScale = { left: BalancePan; right: BalancePan };
export type BalanceRound = { scales: BalanceScale[]; solution: number[] };

/** 무게를 모르는 물건의 기호와 이름 (counts·solution의 순서와 같아요) */
export const BALANCE_ITEMS = [
  { symbol: "■", name: "상자" },
  { symbol: "●", name: "공" },
] as const;

export const MAX_BALANCE_ANSWER = 20;

/** 찾아야 하는 무게의 개수 (■만이면 1, ■와 ●이면 2) */
export function unknownCount(scales: BalanceScale[]): number {
  return scales[0]?.left.counts.length ?? 0;
}

/** 접시 위 전체 무게 */
export function panTotal(pan: BalancePan, solution: number[]): number {
  return pan.counts.reduce((sum, count, index) => sum + count * (solution[index] ?? 0), pan.weight);
}

export function isBalanced(scale: BalanceScale, solution: number[]): boolean {
  return panTotal(scale.left, solution) === panTotal(scale.right, solution);
}

/**
 * 저울 하나를 식으로 바꿔요: coefficients[0]×■ + coefficients[1]×● = constant
 * (왼쪽 접시 − 오른쪽 접시)
 */
export function scaleEquation(scale: BalanceScale): { coefficients: number[]; constant: number } {
  return {
    coefficients: scale.left.counts.map((count, index) => count - (scale.right.counts[index] ?? 0)),
    constant: scale.right.weight - scale.left.weight,
  };
}

const pick = (random: () => number, min: number, max: number) => min + Math.floor(random() * (max - min + 1));

function pan(counts: number[], weight: number): BalancePan {
  return { counts, weight };
}

/** 반반의 확률로 왼쪽·오른쪽 접시를 바꿔요. (물건이 늘 왼쪽에만 있지 않게) */
function maybeSwap(scale: BalanceScale, random: () => number): BalanceScale {
  return random() < 0.5 ? scale : { left: scale.right, right: scale.left };
}

/**
 * 한쪽에 ■ k개와 추 a, 다른 쪽에 ■ m개와 추(나머지 무게)를 올린 저울 (k > m)
 * 예) k=3, m=1, ■=6, a=2  →  ■■■ + 2 = ■ + 14
 */
function oneUnknownScale(x: number, k: number, m: number, a: number, random: () => number): BalanceScale {
  return maybeSwap({ left: pan([k], a), right: pan([m], (k - m) * x + a) }, random);
}

/** 라운드가 오를수록 상자가 많아지고 양쪽에 상자가 올라가요. */
export function makeBalanceRound(round: number, random: () => number = Math.random): BalanceRound {
  if (round <= 1) {
    // ■ + a = b
    const x = pick(random, 2, 12);
    return { scales: [oneUnknownScale(x, 1, 0, pick(random, 1, 9), random)], solution: [x] };
  }
  if (round === 2) {
    // ■■ + a = b
    const x = pick(random, 2, 12);
    return { scales: [oneUnknownScale(x, pick(random, 2, 3), 0, pick(random, 1, 15), random)], solution: [x] };
  }
  if (round === 3) {
    // ■■■ + a = ■ + b
    const x = pick(random, 2, 12);
    const k = pick(random, 3, 4);
    const m = pick(random, 1, 2);
    return { scales: [oneUnknownScale(x, k, m, pick(random, 0, 12), random)], solution: [x] };
  }
  if (round === 4) {
    // ■■■■ + a = ■■ + b (양쪽 상자 개수 차이 2개 이상)
    const x = pick(random, 3, 15);
    const k = pick(random, 4, 5);
    const m = pick(random, 1, k - 2);
    return { scales: [oneUnknownScale(x, k, m, pick(random, 1, 20), random)], solution: [x] };
  }

  // 5라운드: 저울 2개로 ■와 ● 함께 찾기
  //   저울①  ■(×p) + ● = S
  //   저울②  ■(×r) 과 ● 를 비교하고, 가벼운 쪽에 차이만큼 추를 올려요.
  //   (두 식의 ■·● 개수 비율이 달라서 답이 하나로 정해져요)
  const x = pick(random, 2, 12);
  let y = pick(random, 2, 11);
  if (y >= x) y += 1;
  const p = pick(random, 1, 2);
  const r = pick(random, 1, 3);
  const first = maybeSwap({ left: pan([p, 1], 0), right: pan([0, 0], p * x + y) }, random);
  const difference = r * x - y;
  const second = maybeSwap(
    {
      left: pan([r, 0], Math.max(0, -difference)),
      right: pan([0, 1], Math.max(0, difference)),
    },
    random,
  );
  return { scales: [first, second], solution: [x, y] };
}
