"use client";

import { useEffect } from "react";

/**
 * 휴대폰에서도 편하게 숫자를 입력하는 화면 키패드
 * (키보드의 숫자·Backspace·Enter도 함께 쓸 수 있어요)
 */
export function NumberPad({
  value,
  onChange,
  onSubmit,
  maxLength = 4,
  disabled = false,
  submitLabel = "확인",
}: {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  maxLength?: number;
  disabled?: boolean;
  submitLabel?: string;
}) {
  useEffect(() => {
    if (disabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        if (value.length < maxLength) onChange((value === "0" ? "" : value) + event.key);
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
  }, [disabled, maxLength, onChange, onSubmit, value]);

  const press = (digit: string) => {
    if (disabled || value.length >= maxLength) return;
    onChange((value === "0" ? "" : value) + digit);
  };

  const keyClass =
    "h-14 rounded-2xl border-2 border-ink bg-white text-2xl font-black shadow-pop-sm transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-50 sm:h-12";

  return (
    <div className="grid grid-cols-3 gap-2" role="group" aria-label="숫자 키패드">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
        <button key={digit} type="button" className={keyClass} onClick={() => press(digit)} disabled={disabled}>
          {digit}
        </button>
      ))}
      <button
        type="button"
        className={`${keyClass} bg-rose-100 text-xl`}
        onClick={() => onChange(value.slice(0, -1))}
        disabled={disabled}
        aria-label="한 글자 지우기"
      >
        ⌫
      </button>
      <button type="button" className={keyClass} onClick={() => press("0")} disabled={disabled}>
        0
      </button>
      <button
        type="button"
        className={`${keyClass} bg-emerald-300 text-lg`}
        onClick={onSubmit}
        disabled={disabled || value === ""}
      >
        {submitLabel}
      </button>
    </div>
  );
}
