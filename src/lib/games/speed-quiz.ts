/** 사칙연산 스피드 퀴즈 문제 만들기 (답은 항상 0 이상의 정수) */

export type Operator = "+" | "-" | "×" | "÷";

export type SpeedQuestion = {
  a: number;
  b: number;
  op: Operator;
  answer: number;
  text: string;
};

type Random = () => number;

function randInt(min: number, max: number, random: Random): number {
  return Math.floor(random() * (max - min + 1)) + min;
}

/** 맞힌 개수에 따라 단계가 올라가요. (0~9개: 1단계, 10~19개: 2단계, 20개~: 3단계) */
export function speedLevel(correctCount: number): number {
  if (correctCount >= 20) return 3;
  if (correctCount >= 10) return 2;
  return 1;
}

export function makeSpeedQuestion(level: number, random: Random = Math.random): SpeedQuestion {
  const ops: Operator[] = ["+", "-", "×", "÷"];
  const op = ops[randInt(0, 3, random)];

  const addMax = level >= 3 ? 199 : level === 2 ? 99 : 20;
  const addMin = level >= 2 ? 10 : 1;
  const mulMax = level >= 3 ? 15 : level === 2 ? 12 : 9;

  let a: number;
  let b: number;
  let answer: number;

  switch (op) {
    case "+":
      a = randInt(addMin, addMax, random);
      b = randInt(addMin, addMax, random);
      answer = a + b;
      break;
    case "-":
      a = randInt(addMin, addMax, random);
      b = randInt(addMin, addMax, random);
      if (b > a) [a, b] = [b, a];
      answer = a - b;
      break;
    case "×":
      a = randInt(2, mulMax, random);
      b = randInt(2, level >= 3 ? 12 : 9, random);
      answer = a * b;
      break;
    case "÷": {
      b = randInt(2, mulMax, random);
      answer = randInt(2, level >= 3 ? 12 : 9, random);
      a = b * answer; // 나누어떨어지는 문제만
      break;
    }
  }

  return { a, b, op, answer, text: `${a} ${op} ${b}` };
}
