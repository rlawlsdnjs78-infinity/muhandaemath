/**
 * 스피드 소인수분해: 문제 만들기와 답 확인 (브라우저에서 사용, 테스트 가능하도록 순수 함수로 분리)
 *
 * 답 쓰는 법
 *   2×2×3       소수를 × 로 이어 쓰기 (키보드에서는 * 나 x 도 돼요)
 *   2^2×3       같은 소수는 ^ 로 거듭제곱
 */

export type FactorQuestion = {
  n: number;
  /** 작은 소수부터 정렬한 정답 (예: 12 → [2, 2, 3]) */
  factors: number[];
};

type Level = { primes: number[]; minCount: number; maxCount: number; maxN: number };

const LEVELS: Level[] = [
  { primes: [2, 3, 5], minCount: 2, maxCount: 3, maxN: 50 },
  { primes: [2, 3, 5, 7], minCount: 3, maxCount: 4, maxN: 200 },
  { primes: [2, 3, 5, 7, 11, 13], minCount: 3, maxCount: 5, maxN: 1000 },
  { primes: [2, 3, 5, 7, 11, 13, 17, 19], minCount: 4, maxCount: 6, maxN: 5000 },
];

/** 맞힌 개수에 따라 단계가 올라가요. (0~3개: 1단계, 4~9개: 2단계, 10~17개: 3단계, 18개~: 4단계) */
export function primeFactorLevel(solved: number): number {
  if (solved >= 18) return 4;
  if (solved >= 10) return 3;
  if (solved >= 4) return 2;
  return 1;
}

function randomInt(min: number, max: number, random: () => number): number {
  return min + Math.floor(random() * (max - min + 1));
}

export function makeFactorQuestion(level: number, avoid?: number, random: () => number = Math.random): FactorQuestion {
  const rule = LEVELS[Math.min(Math.max(level, 1), LEVELS.length) - 1];

  for (let attempt = 0; attempt < 200; attempt += 1) {
    const count = randomInt(rule.minCount, rule.maxCount, random);
    const factors: number[] = [];
    let n = 1;
    for (let i = 0; i < count; i += 1) {
      const prime = rule.primes[randomInt(0, rule.primes.length - 1, random)];
      factors.push(prime);
      n *= prime;
    }
    if (n <= rule.maxN && n !== avoid) {
      return { n, factors: factors.sort((a, b) => a - b) };
    }
  }
  // 거의 일어나지 않지만, 혹시 못 만들면 쉬운 문제로
  return avoid === 12 ? { n: 18, factors: [2, 3, 3] } : { n: 12, factors: [2, 2, 3] };
}

export function isPrime(value: number): boolean {
  if (!Number.isInteger(value) || value < 2) return false;
  if (value % 2 === 0) return value === 2;
  for (let d = 3; d * d <= value; d += 2) {
    if (value % d === 0) return false;
  }
  return true;
}

/** 곱셈 기호로 쓸 수 있는 글자들 */
const TIMES = /[×*xX·✕]/g;
const MAX_BASE = 1_000_000;
const MAX_EXPONENT = 30;
const MAX_FACTORS = 40;

/**
 * 학생이 쓴 답을 소수 목록으로 바꿔요. 형식이 틀리면 null.
 * 예: "2^3×3×5" → [2, 2, 2, 3, 5]
 */
export function parseFactorInput(text: string): number[] | null {
  const normalized = text.replace(TIMES, "×").replace(/\s+/g, "");
  if (normalized === "") return null;

  const result: number[] = [];
  for (const part of normalized.split("×")) {
    const match = /^(\d{1,7})(?:\^(\d{1,2}))?$/.exec(part);
    if (!match) return null;
    const base = Number(match[1]);
    const exponent = match[2] === undefined ? 1 : Number(match[2]);
    if (base > MAX_BASE || exponent < 1 || exponent > MAX_EXPONENT) return null;
    if (result.length + exponent > MAX_FACTORS) return null;
    for (let i = 0; i < exponent; i += 1) result.push(base);
  }
  return result;
}

export type FactorCheck =
  | { ok: true }
  | { ok: false; reason: "format" }
  | { ok: false; reason: "not_prime"; value: number }
  | { ok: false; reason: "product"; product: number | null };

export function checkFactorization(n: number, text: string): FactorCheck {
  const factors = parseFactorInput(text);
  if (!factors) return { ok: false, reason: "format" };

  const notPrime = factors.find((factor) => !isPrime(factor));
  if (notPrime !== undefined) return { ok: false, reason: "not_prime", value: notPrime };

  let product = 1;
  for (const factor of factors) {
    product *= factor;
    if (product > Number.MAX_SAFE_INTEGER) return { ok: false, reason: "product", product: null };
  }
  return product === n ? { ok: true } : { ok: false, reason: "product", product };
}

/**
 * 수를 한국어로 읽었을 때 끝에 받침이 있는지 (조사 고르기용)
 * 끝자리 2(이)·4(사)·5(오)·9(구)는 받침이 없고, 나머지(0은 십·백·천·만)는 받침이 있어요.
 */
export function hasFinalConsonant(value: number): boolean {
  return ![2, 4, 5, 9].includes(Math.abs(Math.trunc(value)) % 10);
}

const topic = (value: number) => `${value}${hasFinalConsonant(value) ? "은" : "는"}`;
const subject = (value: number) => `${value}${hasFinalConsonant(value) ? "이" : "가"}`;
const copula = (value: number) => `${value}${hasFinalConsonant(value) ? "이에요" : "예요"}`;

/** 틀렸을 때 보여 줄 힌트 */
export function factorHint(n: number, check: FactorCheck): string {
  if (check.ok) return "정답!";
  switch (check.reason) {
    case "format":
      return "소수를 × 로 이어 써 주세요. 예: 2×2×3";
    case "not_prime":
      return check.value === 1 ? "1은 소수가 아니에요." : `${topic(check.value)} 소수가 아니에요. 더 나눠 볼까요?`;
    case "product":
      return check.product === null || check.product > 1_000_000_000
        ? `곱이 너무 커요. 곱해서 ${subject(n)} 되어야 해요.`
        : `곱하면 ${copula(check.product)}. ${subject(n)} 되어야 해요.`;
  }
}

const SUPERSCRIPT_DIGITS = "⁰¹²³⁴⁵⁶⁷⁸⁹";

export function toSuperscript(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => SUPERSCRIPT_DIGITS[Number(digit)]);
}

/** 정답 보여 주기: [2, 2, 2, 3, 5] → "2³ × 3 × 5" */
export function formatFactorization(factors: number[]): string {
  const counts = new Map<number, number>();
  for (const factor of factors) counts.set(factor, (counts.get(factor) ?? 0) + 1);
  return [...counts.entries()]
    .sort(([a], [b]) => a - b)
    .map(([prime, count]) => (count === 1 ? `${prime}` : `${prime}${toSuperscript(count)}`))
    .join(" × ");
}
