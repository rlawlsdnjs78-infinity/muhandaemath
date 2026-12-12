/**
 * 등식 완성 문제 만들기
 * 예) 7 [?] 3 = 21  →  ×
 *     [?] + 5 = 12  →  7
 *     3 + 4 [?] 2 = 11 → ×  (곱셈·나눗셈 먼저!)
 *
 * 정답이 보기 중 딱 하나만 되도록 모든 보기를 직접 계산해서 확인해요.
 */

export type Op = "+" | "-" | "×" | "÷";
export type Token = { kind: "num"; value: number } | { kind: "op"; value: Op };

export type EquationQuestion = {
  tokens: Token[];
  result: number;
  blankIndex: number;
  blankKind: "num" | "op";
  answer: string;
  choices: string[];
  level: number;
};

export const OPS: Op[] = ["+", "-", "×", "÷"];
export const OP_LABEL: Record<Op, string> = { "+": "+", "-": "−", "×": "×", "÷": "÷" };

type Random = () => number;

function randInt(min: number, max: number, random: Random): number {
  return Math.floor(random() * (max - min + 1)) + min;
}

function shuffle<T>(items: T[], random: Random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** 곱셈·나눗셈 먼저 계산. exact는 모든 나눗셈이 나누어떨어졌는지 여부 */
export function evaluate(tokens: Token[]): { value: number; exact: boolean } | null {
  const first = tokens[0];
  if (!first || first.kind !== "num") return null;

  const terms: number[] = [first.value];
  const addOps: Op[] = [];
  let exact = true;

  for (let i = 1; i < tokens.length; i += 2) {
    const opToken = tokens[i];
    const numToken = tokens[i + 1];
    if (opToken?.kind !== "op" || numToken?.kind !== "num") return null;
    const n = numToken.value;
    const last = terms.length - 1;
    if (opToken.value === "×") {
      terms[last] *= n;
    } else if (opToken.value === "÷") {
      if (n === 0) return null;
      if (terms[last] % n !== 0) exact = false;
      terms[last] /= n;
    } else {
      addOps.push(opToken.value);
      terms.push(n);
    }
  }

  let value = terms[0];
  addOps.forEach((op, index) => {
    value = op === "+" ? value + terms[index + 1] : value - terms[index + 1];
  });
  return { value, exact };
}

function equals(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-9;
}

/** 점수(맞힌 개수)에 따른 단계: 1~4 */
export function equationLevel(correctCount: number): number {
  if (correctCount >= 25) return 4;
  if (correctCount >= 12) return 3;
  if (correctCount >= 5) return 2;
  return 1;
}

function makeTwoNumberExpression(level: number, random: Random): Token[] {
  const op = OPS[randInt(0, 3, random)];
  const big = level >= 2;
  let a: number;
  let b: number;
  switch (op) {
    case "+":
      a = randInt(big ? 10 : 1, big ? 60 : 20, random);
      b = randInt(big ? 10 : 1, big ? 60 : 20, random);
      break;
    case "-":
      a = randInt(big ? 10 : 2, big ? 90 : 20, random);
      b = randInt(1, a, random);
      break;
    case "×":
      a = randInt(2, big ? 12 : 9, random);
      b = randInt(2, big ? 12 : 9, random);
      break;
    case "÷":
      b = randInt(2, big ? 12 : 9, random);
      a = b * randInt(2, big ? 12 : 9, random);
      break;
  }
  return [
    { kind: "num", value: a },
    { kind: "op", value: op },
    { kind: "num", value: b },
  ];
}

function makeThreeNumberExpression(level: number, random: Random): Token[] {
  const max = level >= 4 ? 15 : 10;
  const op1 = OPS[randInt(0, 3, random)];
  const op2 = OPS[randInt(0, 3, random)];
  const n = [randInt(1, max, random), randInt(1, max, random), randInt(1, max, random)];
  // 나눗셈이 나누어떨어질 가능성을 높이기 위해 앞 숫자를 배수로
  if (op1 === "÷") {
    n[1] = randInt(2, 9, random);
    n[0] = n[1] * randInt(1, 9, random);
  }
  if (op2 === "÷") {
    n[2] = randInt(2, 9, random);
    if (op1 === "+" || op1 === "-") n[1] = n[2] * randInt(1, 9, random);
  }
  return [
    { kind: "num", value: n[0] },
    { kind: "op", value: op1 },
    { kind: "num", value: n[1] },
    { kind: "op", value: op2 },
    { kind: "num", value: n[2] },
  ];
}

function numberDistractors(tokens: Token[], blankIndex: number, answer: number, result: number, random: Random): number[] {
  const candidates = shuffle(
    [answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10, answer * 2, Math.round(answer / 2), answer + 3, answer - 3],
    random,
  );
  const picked: number[] = [];
  for (const candidate of candidates) {
    if (candidate < 0 || candidate === answer || picked.includes(candidate)) continue;
    const trial = tokens.map((token, index) =>
      index === blankIndex ? ({ kind: "num", value: candidate } as Token) : token,
    );
    const evaluated = evaluate(trial);
    // 0으로 나누게 되는 보기, 또는 등식을 만족해서 정답이 두 개가 되는 보기는 제외
    if (!evaluated || equals(evaluated.value, result)) continue;
    picked.push(candidate);
    if (picked.length === 3) break;
  }
  return picked;
}

export function makeEquationQuestion(correctCount: number, random: Random = Math.random): EquationQuestion {
  const level = equationLevel(correctCount);

  for (let attempt = 0; attempt < 300; attempt += 1) {
    const useThree = level >= 3 && random() < (level >= 4 ? 0.8 : 0.6);
    const tokens = useThree ? makeThreeNumberExpression(level, random) : makeTwoNumberExpression(level, random);

    const evaluated = evaluate(tokens);
    if (!evaluated || !evaluated.exact) continue;
    const result = evaluated.value;
    if (!Number.isInteger(result) || result < 0 || result > 999) continue;

    // 빈칸 위치: 숫자 또는 연산 기호
    const blankIndex = randInt(0, tokens.length - 1, random);
    const blank = tokens[blankIndex];

    if (blank.kind === "op") {
      const working = OPS.filter((op) => {
        const trial = tokens.map((token, index) =>
          index === blankIndex ? ({ kind: "op", value: op } as Token) : token,
        );
        const value = evaluate(trial);
        return value !== null && equals(value.value, result);
      });
      if (working.length !== 1) continue; // 예) 2 ? 2 = 4 는 +와 × 둘 다 정답 → 다시
      return {
        tokens,
        result,
        blankIndex,
        blankKind: "op",
        answer: blank.value,
        choices: [...OPS],
        level,
      };
    }

    const distractors = numberDistractors(tokens, blankIndex, blank.value, result, random);
    if (distractors.length < 3) continue;
    return {
      tokens,
      result,
      blankIndex,
      blankKind: "num",
      answer: String(blank.value),
      choices: shuffle([String(blank.value), ...distractors.map(String)], random),
      level,
    };
  }

  // 혹시 못 만들면 가장 쉬운 기본 문제
  return {
    tokens: [
      { kind: "num", value: 3 },
      { kind: "op", value: "×" },
      { kind: "num", value: 4 },
    ],
    result: 12,
    blankIndex: 1,
    blankKind: "op",
    answer: "×",
    choices: [...OPS],
    level,
  };
}
