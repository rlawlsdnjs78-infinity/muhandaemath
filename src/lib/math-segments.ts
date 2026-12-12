/**
 * 글을 '일반 글자'와 '수식'으로 나눠요.
 *   $x^2+1$     → 문장 속 수식
 *   $$\frac12$$ → 한 줄 전체 수식
 *   \$          → 수식이 아닌 진짜 달러 기호
 *
 * 나눈 결과는 React가 글자로만 표시하고(HTML로 해석하지 않음),
 * 수식 부분만 KaTeX 안전 모드로 그려요.
 */

export type Segment =
  | { type: "text"; value: string }
  | { type: "inline"; value: string }
  | { type: "display"; value: string };

/** 수식 하나의 최대 길이와 글 하나당 최대 수식 개수 (너무 무거운 글 방지) */
export const MAX_MATH_LENGTH = 400;
export const MAX_MATH_SEGMENTS = 40;

function findClosing(input: string, from: number, delimiter: "$" | "$$"): number {
  for (let i = from; i < input.length; i += 1) {
    const char = input[i];
    if (char === "\\") {
      i += 1; // \$ 같은 이스케이프는 건너뛰기
      continue;
    }
    if (delimiter === "$$") {
      if (char === "$" && input[i + 1] === "$") return i;
    } else if (char === "$") {
      return i;
    } else if (char === "\n") {
      return -1; // 문장 속 수식은 줄을 넘지 않아요.
    }
  }
  return -1;
}

export function splitMath(input: string): Segment[] {
  const segments: Segment[] = [];
  let buffer = "";
  let mathCount = 0;
  let i = 0;

  const flush = () => {
    if (buffer) segments.push({ type: "text", value: buffer });
    buffer = "";
  };

  while (i < input.length) {
    const char = input[i];

    if (char === "\\" && input[i + 1] === "$") {
      buffer += "$";
      i += 2;
      continue;
    }

    if (char === "$" && mathCount < MAX_MATH_SEGMENTS) {
      const isDisplay = input[i + 1] === "$";
      const delimiter = isDisplay ? "$$" : "$";
      const start = i + delimiter.length;
      const end = findClosing(input, start, delimiter);

      if (end !== -1) {
        const raw = input.slice(start, end);
        const body = raw.trim();
        const valid = isDisplay
          ? body.length > 0
          : // "$5와 $10"처럼 돈을 쓴 경우를 수식으로 오해하지 않도록
            raw.length > 0 && raw === body && !/\d/.test(input[end + 1] ?? "");

        if (valid && body.length <= MAX_MATH_LENGTH) {
          flush();
          segments.push({ type: isDisplay ? "display" : "inline", value: body });
          mathCount += 1;
          i = end + delimiter.length;
          continue;
        }
      }
    }

    buffer += char;
    i += 1;
  }

  flush();
  return segments;
}
