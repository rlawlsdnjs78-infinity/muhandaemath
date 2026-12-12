"use client";

import "katex/dist/katex.min.css";

import katex from "katex";
import { Fragment, useEffect, useMemo, useRef } from "react";

import { excerptSegments, type Segment, splitMath } from "@/lib/math-segments";

/**
 * 사용자 글을 안전하게 보여 주는 컴포넌트
 * - 일반 글자는 React가 '글자 그대로' 표시해요. (HTML 태그를 써도 실행되지 않음)
 * - dangerouslySetInnerHTML은 사용하지 않아요.
 * - 수식은 KaTeX가 DOM API로 직접 그리고, 안전 모드(trust: false)로 \href, \url,
 *   \includegraphics, \htmlClass 같은 위험한 명령을 막아요.
 */

const KATEX_OPTIONS = {
  throwOnError: false,
  trust: false,
  strict: "ignore",
  maxSize: 20,
  maxExpand: 300,
  output: "htmlAndMathml",
} as const;

function MathSpan({ tex, display }: { tex: string; display: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const fallback = display ? `$$${tex}$$` : `$${tex}$`;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    try {
      katex.render(tex, element, { ...KATEX_OPTIONS, displayMode: display });
    } catch {
      // 그릴 수 없는 수식은 원래 글자 그대로 보여 줘요.
      element.textContent = fallback;
    }
  }, [tex, display, fallback]);

  // 처음(서버 렌더링)에는 원래 글자를 보여 주고, 브라우저에서 수식으로 바꿔요.
  return (
    <span ref={ref} className={display ? "my-1 block" : undefined}>
      {fallback}
    </span>
  );
}

function renderSegments(segments: Segment[]) {
  return segments.map((segment, index) =>
    segment.type === "text" ? (
      <Fragment key={index}>{segment.value}</Fragment>
    ) : (
      // 수식이 바뀌면 새로 그리도록 key에 수식을 넣어요.
      <MathSpan key={`${index}:${segment.value}`} tex={segment.value} display={segment.type === "display"} />
    ),
  );
}

export function MathText({ text, className }: { text: string; className?: string }) {
  const segments = useMemo(() => splitMath(text), [text]);

  return <div className={`whitespace-pre-wrap break-words ${className ?? ""}`}>{renderSegments(segments)}</div>;
}

/** 미리보기 카드용: 글 앞부분만 한 문단으로 보여 주고, 수식은 문장 속 수식으로 그려요. */
export function MathExcerpt({ text, max = 80, className }: { text: string; max?: number; className?: string }) {
  const segments = useMemo(() => excerptSegments(text, max), [text, max]);

  return <p className={`break-words ${className ?? ""}`}>{renderSegments(segments)}</p>;
}
