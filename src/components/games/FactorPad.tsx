"use client";

import { useEffect } from "react";

/**
 * 소인수분해 답 입력 키패드 (휴대폰에서도 편하게)
 * 키보드도 쓸 수 있어요: 숫자, × (* 또는 x), ^, Backspace, Enter
 */

const MAX_INPUT_LENGTH = 40;

/** 지금 입력 끝에 글자를 붙여도 되는지 확인하고, 붙인 결과를 돌려줘요. */
export function appendFactorKey(value: string, key: string): string {
  if (value.length >= MAX_INPUT_LENGTH) return value;
  const last = value.length > 0 ? value[value.length - 1] : "";
  const parts = value.split("×");
  const currentPart = parts[parts.length - 1];

  if (/^[0-9]$/.test(key)) {
    // 0으로 시작하는 수(예: 03)는 막아요.
    const pieces = currentPart.split("^");
    const currentNumber = pieces[pieces.length - 1];
    if (currentNumber === "0") return value.slice(0, -1) + key;
    return value + key;
  }
  if (key === "×") {
    return /[0-9]/.test(last) ? value + "×" : value;
  }
  if (key === "^") {
    return /[0-9]/.test(last) && !currentPart.includes("^") ? value + "^" : value;
  }
  return value;
}

export function FactorPad({
  value,
  onChange,
  onSubmit,
  disabled = false,
}: {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
}) {
  useEffect(() => {
    if (disabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      let key: string | null = null;
      if (/^[0-9]$/.test(event.key)) key = event.key;
      else if (["*", "x", "X", "×"].includes(event.key)) key = "×";
      else if (event.key === "^") key = "^";

      if (key) {
        event.preventDefault();
        onChange(appendFactorKey(value, key));
      } else if (event.key === "Backspace") {
        event.preventDefault();
        onChange(value.slice(0, -1));
      } else if (event.key === "Enter") {
        event.preventDefault();
        onSubmit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [disabled, onChange, onSubmit, value]);

  const press = (key: string) => {
    if (!disabled) onChange(appendFactorKey(value, key));
  };

  const keyClass =
    "h-14 rounded-2xl border-2 border-ink bg-white text-2xl font-black shadow-pop-sm transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-50 sm:h-12";

  const digit = (d: string) => (
    <button key={d} type="button" className={keyClass} onClick={() => press(d)} disabled={disabled}>
      {d}
    </button>
  );

  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="소인수분해 키패드">
      {digit("7")}
      {digit("8")}
      {digit("9")}
      <button
        type="button"
        className={`${keyClass} bg-rose-100 text-xl`}
        onClick={() => onChange(value.slice(0, -1))}
        disabled={disabled}
        aria-label="한 글자 지우기"
      >
        ⌫
      </button>
      {digit("4")}
      {digit("5")}
      {digit("6")}
      <button
        type="button"
        className={`${keyClass} bg-violet-100 text-violet-800`}
        onClick={() => press("×")}
        disabled={disabled}
        aria-label="곱하기"
      >
        ×
      </button>
      {digit("1")}
      {digit("2")}
      {digit("3")}
      <button
        type="button"
        className={`${keyClass} bg-sky-100 text-xl text-sky-800`}
        onClick={() => press("^")}
        disabled={disabled}
        aria-label="거듭제곱 (지수 쓰기)"
      >
        x<sup>n</sup>
      </button>
      <button type="button" className={`${keyClass} col-span-2`} onClick={() => press("0")} disabled={disabled}>
        0
      </button>
      <button
        type="button"
        className={`${keyClass} col-span-2 bg-emerald-300 text-lg`}
        onClick={onSubmit}
        disabled={disabled || value === ""}
      >
        확인
      </button>
    </div>
  );
}

/** 입력 중인 답을 보기 좋게: "2^3×5" → 2³ × 5 */
export function FactorInputPreview({ value }: { value: string }) {
  if (value === "") return <span className="text-violet-300">?</span>;
  const parts = value.split("×");
  return (
    <>
      {parts.map((part, index) => {
        const [base, exponent] = part.split("^");
        return (
          <span key={index}>
            {index > 0 && <span className="mx-1 text-violet-400">×</span>}
            {base}
            {exponent !== undefined && (
              <sup className="text-[0.6em] text-sky-700">{exponent === "" ? "□" : exponent}</sup>
            )}
            {base === "" && exponent === undefined && <span className="text-violet-300">□</span>}
          </span>
        );
      })}
    </>
  );
}
